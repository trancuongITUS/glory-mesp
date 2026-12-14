import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { DataSource, QueryRunner } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Currency } from '../src/currencies/currency.entity.js';
import { CurrencyModule } from '../src/currencies/currency.module.js';
import { CurrencyService } from '../src/currencies/currency.service.js';
import { currencyTestDatabase } from './currency-database.js';

let database: DataSource;
let app: INestApplication | undefined;
let schemaLock: QueryRunner | undefined;
let ownsSchema = false;
let url: string;

const usd = { code: ' usd ', name: ' Đô la Mỹ ', decimalPlaces: 2 };

function request(path = '', method = 'GET', body?: unknown) {
  return fetch(url + path, {
    method,
    headers:
      body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function create(code: string) {
  const response = await request('', 'POST', {
    code,
    name: code,
    decimalPlaces: 2,
  });
  expect(response.status).toBe(201);
  return (await response.json()) as { id: string; code: string };
}

async function readSeeds() {
  return database.getRepository(Currency).find({ order: { code: 'ASC' } });
}

async function withLockedTransaction(
  work: (transaction: QueryRunner) => Promise<void>,
) {
  const transaction = database.createQueryRunner();
  try {
    await transaction.startTransaction();
    await work(transaction);
  } finally {
    if (transaction.isTransactionActive)
      await transaction.rollbackTransaction();
    await transaction.release();
  }
}

async function expectBlockedBy(transaction: QueryRunner) {
  const [{ pid }] = await transaction.query('SELECT pg_backend_pid() AS pid');
  await expect
    .poll(async () => {
      const [{ blocked }] = await database.query(
        'SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid))) AS blocked',
        [pid],
      );
      return blocked;
    })
    .toBe(true);
}

beforeAll(async () => {
  database = currencyTestDatabase();
  await database.initialize();
  schemaLock = database.createQueryRunner();
  const [{ locked }] = await schemaLock.query(
    "SELECT pg_try_advisory_lock(hashtext('mesp:currency-integration')) AS locked",
  );
  if (!locked)
    throw new Error(
      'The integration database is already in use by another test run.',
    );
  const tables = await schemaLock.query(
    "SELECT 1 FROM pg_class WHERE relnamespace = 'public'::regnamespace",
  );
  if (tables.length !== 0)
    throw new Error(
      'The integration database must have an empty public schema.',
    );
  ownsSchema = true;

  expect((await database.runMigrations()).map(({ name }) => name)).toEqual([
    'Baseline1796947200000',
    'CreateCurrencies1797206400000',
  ]);
  expect(await database.runMigrations()).toEqual([]);
  expect(await database.showMigrations()).toBe(false);

  expect(await readSeeds()).toEqual([
    expect.objectContaining({
      code: 'JPY',
      name: 'Yên Nhật',
      decimalPlaces: 0,
      isActive: true,
    }),
    expect.objectContaining({
      code: 'USD',
      name: 'Đô la Mỹ',
      decimalPlaces: 2,
      isActive: true,
    }),
    expect.objectContaining({
      code: 'VND',
      name: 'Đồng Việt Nam',
      decimalPlaces: 0,
      isActive: true,
    }),
  ]);

  await database.undoLastMigration();
  expect(
    await database.query(
      "SELECT to_regclass('public.currencies') AS table_name",
    ),
  ).toEqual([{ table_name: null }]);
  expect((await database.runMigrations()).map(({ name }) => name)).toEqual([
    'CreateCurrencies1797206400000',
  ]);
  expect(await readSeeds()).toHaveLength(3);

  app = await NestFactory.create(
    {
      module: class CurrencyHttpTestModule {},
      imports: [TypeOrmModule.forRoot(database.options), CurrencyModule],
    },
    { logger: false, abortOnError: false },
  );
  app.setGlobalPrefix('api');
  await app.listen(0, '127.0.0.1');
  url = (await app.getUrl()) + '/api/currencies';
}, 20_000);

afterAll(async () => {
  try {
    await app?.close();
    if (ownsSchema) {
      await schemaLock?.query(
        'DROP TABLE IF EXISTS public.currencies, public.migrations',
      );
    }
  } finally {
    if (schemaLock) await schemaLock.release();
    if (database?.isInitialized) await database.destroy();
  }
});

describe('currency catalogue on PostgreSQL', () => {
  it.each([
    ['USD', 'Duplicate', 2, 'currencies_code_unique'],
    ['eur', 'Lowercase', 2, 'currencies_code_format'],
    ['EUR', '   ', 2, 'currencies_name_not_blank'],
    ['EUR', 'Euro', -1, 'currencies_decimal_places_range'],
    ['EUR', 'Euro', 7, 'currencies_decimal_places_range'],
  ])(
    'enforces database constraints for %s / %s / %s',
    async (code, name, decimals, constraint) => {
      await expect(
        database.query(
          'INSERT INTO currencies (id, code, name, decimal_places) VALUES ($1, $2, $3, $4)',
          [randomUUID(), code, name, decimals],
        ),
      ).rejects.toMatchObject({ driverError: { constraint } });
    },
  );

  it('rejects duplicate USD with a seeded database and accepts normalized USD without that fixture', async () => {
    for (const code of ['USD', ' usd ']) {
      const duplicate = await request('', 'POST', { ...usd, code });
      expect(duplicate.status).toBe(409);
      expect(await duplicate.json()).toMatchObject({
        code: 'CURRENCY_CODE_EXISTS',
      });
    }
    await database.getRepository(Currency).delete({ code: 'USD' });
    const response = await request('', 'POST', usd);
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      id: expect.any(String),
      code: 'USD',
      name: 'Đô la Mỹ',
      decimalPlaces: 2,
      isActive: true,
      codeLocked: false,
    });
  });

  it('returns exactly one success for simultaneous creates of a new code', async () => {
    const responses = await Promise.all(
      ['CAD', ' cad '].map((code) => request('', 'POST', { ...usd, code })),
    );
    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(
      await responses.find(({ status }) => status === 409)?.json(),
    ).toMatchObject({
      code: 'CURRENCY_CODE_EXISTS',
    });
  });

  it('checks body, query and id types before touching the database', async () => {
    for (const input of [
      { code: 'ZZZ' },
      { code: null },
      { name: '  ' },
      { name: 'Euro\0' },
      { isActive: 'false' },
      { decimalPlaces: -1 },
      { decimalPlaces: 1.5 },
      { decimalPlaces: 7 },
      { decimalPlaces: '2' },
      { decimalPlaces: null },
      { id: randomUUID() },
      { usedAt: null },
      { codeLocked: true },
    ]) {
      expect(
        (await request('', 'POST', { ...usd, code: 'AUD', ...input })).status,
      ).toBe(400);
    }
    expect((await request('?active=0')).status).toBe(400);
    expect((await request('?q=%00')).status).toBe(400);
    expect((await request('/no-id')).status).toBe(400);
    expect((await request('/' + randomUUID())).status).toBe(404);
    const currency = await create('AUD');
    expect((await request('/' + currency.id, 'PATCH', {})).status).toBe(400);
    expect(
      (await request('/' + currency.id, 'PATCH', { code: 'ZZZ' })).status,
    ).toBe(400);
  });

  it('searches literal code and name, sorts by code, and toggles through both active filters', async () => {
    const response = await request('?q=ĐỒNG');
    const [vnd] = await response.json();
    expect(vnd.code).toBe('VND');
    expect(await (await request('?q=%25')).json()).toEqual([]);
    expect(await (await request('?q=vnd&active=true')).json()).toEqual([vnd]);

    expect(
      (await request('/' + vnd.id, 'PATCH', { isActive: false })).status,
    ).toBe(200);
    expect(await (await request('?q=vnd&active=true')).json()).toEqual([]);
    const inactive = { ...vnd, isActive: false };
    expect(await (await request('?q=vnd&active=false')).json()).toEqual([
      inactive,
    ]);
    expect(await (await request('?q=vnd')).json()).toEqual([inactive]);
    expect(await (await request('/' + vnd.id)).json()).toEqual(inactive);

    expect(
      await (await request('/' + vnd.id, 'PATCH', { isActive: true })).json(),
    ).toEqual(vnd);
    const all = (await (await request()).json()) as { code: string }[];
    const codes = all.map(({ code }) => code);
    expect(codes).toEqual([...codes].sort());
  });

  it('updates unused codes, accepts 0 and 6, and preserves previously assigned codes', async () => {
    const currency = await create('CHF');
    const id = '/' + currency.id;
    expect(
      await (
        await request(id, 'PATCH', { code: ' nzd ', decimalPlaces: 0 })
      ).json(),
    ).toMatchObject({ code: 'NZD', decimalPlaces: 0 });
    await database.getRepository(Currency).update(currency.id, { code: 'BGN' });
    expect(
      await (
        await request(id, 'PATCH', { code: 'bgn', decimalPlaces: 6 })
      ).json(),
    ).toMatchObject({ code: 'BGN', decimalPlaces: 6 });
    expect(
      await (await request(id, 'PATCH', { name: 'Bulgarian lev' })).json(),
    ).toMatchObject({ code: 'BGN', name: 'Bulgarian lev' });
  });

  it('blocks a code change behind first use, then allows other fields to change', async () => {
    const currency = await create('EUR');
    const id = '/' + currency.id;
    await withLockedTransaction(async (transaction) => {
      const service = app!.get(CurrencyService);
      const marked = await service.markUsed(
        transaction.manager,
        currency.id,
        'EUR',
      );
      const patch = request(id, 'PATCH', { code: 'GBP' });
      await expectBlockedBy(transaction);
      await transaction.commitTransaction();
      const response = await patch;
      expect(response.status).toBe(409);
      expect(await response.json()).toMatchObject({
        code: 'CURRENCY_CODE_LOCKED',
      });
      await database.transaction(async (manager) => {
        expect(
          (await service.markUsed(manager, currency.id, 'EUR')).usedAt,
        ).toEqual(marked.usedAt);
      });
    });
    expect(
      await (
        await request(id, 'PATCH', {
          code: 'eur',
          name: 'Euro',
          decimalPlaces: 6,
        })
      ).json(),
    ).toMatchObject({
      code: 'EUR',
      name: 'Euro',
      decimalPlaces: 6,
      codeLocked: true,
    });
  });

  it('checks the latest code after taking the lock, rejects inactive rows and rolls back first use', async () => {
    const currency = await create('SEK');
    const service = app!.get(CurrencyService);
    await withLockedTransaction(async (transaction) => {
      await transaction.manager.update(Currency, currency.id, { code: 'NOK' });
      const staleUse = database.transaction((manager) =>
        service.markUsed(manager, currency.id, 'SEK'),
      );
      const rejection = expect(staleUse).rejects.toMatchObject({
        response: { code: 'CURRENCY_CODE_CHANGED' },
      });
      await expectBlockedBy(transaction);
      await transaction.commitTransaction();
      await rejection;
    });

    await expect(
      database.transaction(async (manager) => {
        await service.markUsed(manager, currency.id, 'NOK');
        throw new Error('price write failed');
      }),
    ).rejects.toThrow('price write failed');
    expect(await (await request('/' + currency.id)).json()).toMatchObject({
      codeLocked: false,
    });

    await request('/' + currency.id, 'PATCH', { isActive: false });
    await expect(
      database.transaction((manager) =>
        service.markUsed(manager, currency.id, 'NOK'),
      ),
    ).rejects.toMatchObject({ response: { code: 'CURRENCY_INACTIVE' } });
    expect(await (await request('/' + currency.id)).json()).toMatchObject({
      codeLocked: false,
    });
  });
});
