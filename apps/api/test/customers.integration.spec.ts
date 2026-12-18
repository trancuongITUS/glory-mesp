import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { environmentConfig } from '../src/config/environment.js';
import { Currency } from '../src/currencies/currency.entity.js';
import { Customer } from '../src/customers/customer.entity.js';
import { CustomerModule } from '../src/customers/customer.module.js';
import { CustomerService } from '../src/customers/customer.service.js';
import {
  expectBlockedBy,
  openIntegrationDatabase,
  withLockedTransaction,
} from './integration-database.js';

let integration:
  Awaited<ReturnType<typeof openIntegrationDatabase>> | undefined;
let database: DataSource;
let app: INestApplication | undefined;
let service: CustomerService;
let url: string;

const uomMigration = 'CreateUnitsOfMeasure1797379200000';
const customerMigration = 'CreateCustomers1797292800000';

function request(path = '', method = 'GET', body?: unknown) {
  return fetch(url + path, {
    method,
    headers:
      body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function create(code: string, name = code, isActive?: boolean) {
  const response = await request('', 'POST', { code, name, isActive });
  expect(response.status).toBe(201);
  return (await response.json()) as {
    id: string;
    code: string;
    name: string;
    isActive: boolean;
    codeLocked: boolean;
  };
}

async function expectError(response: Response, status: number, code: string) {
  expect(response.status).toBe(status);
  expect(await response.json()).toMatchObject({ code });
}

beforeAll(async () => {
  integration = await openIntegrationDatabase();
  database = integration.database;
  expect((await database.runMigrations()).map(({ name }) => name)).toEqual([
    'Baseline1796947200000',
    'CreateCurrencies1797206400000',
    customerMigration,
    uomMigration,
    'CreateDeliveryAddresses1797465600000',
  ]);
  expect(await database.runMigrations()).toEqual([]);
  expect(await database.showMigrations()).toBe(false);
  expect(await database.getRepository(Customer).count()).toBe(0);

  // Recreate the MESP-18 schema with existing data before testing the upgrade.
  await database.undoLastMigration();
  await database.undoLastMigration();
  await database.undoLastMigration();
  expect(
    await database.query("SELECT to_regclass('public.customers') AS relation"),
  ).toEqual([{ relation: null }]);
  const currencies = database.getRepository(Currency);
  expect(await currencies.count()).toBe(3);
  await currencies.update(
    { code: 'USD' },
    { name: 'US Dollar', isActive: false },
  );
  const previousCurrencies = await currencies.find({ order: { code: 'ASC' } });

  expect((await database.runMigrations()).map(({ name }) => name)).toEqual([
    customerMigration,
    uomMigration,
    'CreateDeliveryAddresses1797465600000',
  ]);
  expect(await currencies.find({ order: { code: 'ASC' } })).toEqual(
    previousCurrencies,
  );
  await database.undoLastMigration();
  await database.undoLastMigration();
  await database.undoLastMigration();
  expect(await currencies.find({ order: { code: 'ASC' } })).toEqual(
    previousCurrencies,
  );

  await database.undoLastMigration();
  expect(
    await database.query("SELECT to_regclass('public.currencies') AS relation"),
  ).toEqual([{ relation: null }]);
  expect((await database.runMigrations()).map(({ name }) => name)).toEqual([
    'CreateCurrencies1797206400000',
    customerMigration,
    uomMigration,
    'CreateDeliveryAddresses1797465600000',
  ]);
  expect(await database.runMigrations()).toEqual([]);
  expect(await database.getRepository(Customer).count()).toBe(0);
  expect(
    (await currencies.find({ order: { code: 'ASC' } })).map(({ code }) => code),
  ).toEqual(['JPY', 'USD', 'VND']);

  app = await NestFactory.create(
    {
      module: class CustomerHttpTestModule {},
      imports: [
        TypeOrmModule.forRoot(database.options),
        {
          module: class CustomerRuntimeConfig {},
          global: true,
          providers: [{
            provide: environmentConfig.KEY,
            useValue: { NODE_ENV: 'test', MESP_CUSTOMER_LOCAL_WRITES: true },
          }],
          exports: [environmentConfig.KEY],
        },
        CustomerModule,
      ],
    },
    { logger: false, abortOnError: false },
  );
  app.setGlobalPrefix('api');
  await app.listen(0, '127.0.0.1');
  url = (await app.getUrl()) + '/api/customers';
  service = app.get(CustomerService);
}, 20_000);

afterAll(async () => {
  try {
    await app?.close();
  } finally {
    await integration?.close();
  }
});

describe('customer catalogue on PostgreSQL', () => {
  it.each([
    ['', 'Tên', 'customers_code_format'],
    ['mã', 'Tên', 'customers_code_format'],
    [' ABC', 'Tên', 'customers_code_format'],
    ['ABC\u00a0', 'Tên', 'customers_code_format'],
    ['É'.repeat(1025), 'Tên', 'customers_code_format'],
    ['ABC', '\t', 'customers_name_format'],
    ['ABC', ' Tên', 'customers_name_format'],
    ['ABC', '', 'customers_name_format'],
  ])(
    'rejects invalid direct inserts for %j and %j',
    async (code, name, constraint) => {
      await expect(
        database.query(
          'INSERT INTO customers (id, code, name) VALUES ($1, $2, $3)',
          [randomUUID(), code, name],
        ),
      ).rejects.toMatchObject({ driverError: { constraint } });
    },
  );

  it('enforces normalized uniqueness across concurrent creates and for inactive rows', async () => {
    const results = await Promise.all(
      ['KH001', ' kh001 '].map((code) =>
        request('', 'POST', { code, name: ' Cùng tên ' }),
      ),
    );
    expect(results.map(({ status }) => status).sort()).toEqual([201, 409]);
    const winner = results.find(({ status }) => status === 201)!;
    const saved = await winner.json();
    expect(saved).toEqual({
      id: expect.any(String),
      code: 'KH001',
      name: 'Cùng tên',
      isActive: true,
      codeLocked: false,
    });
    await expectError(
      results.find(({ status }) => status === 409)!,
      409,
      'CUSTOMER_CODE_EXISTS',
    );
    expect(
      await database.getRepository(Customer).countBy({ code: 'KH001' }),
    ).toBe(1);
    expect(
      (await request('/' + saved.id, 'PATCH', { isActive: false })).status,
    ).toBe(200);
    expect(await (await request('/' + saved.id)).json()).toMatchObject({
      isActive: false,
    });
    await expect(
      database.query(
        'INSERT INTO customers (id, code, name) VALUES ($1, $2, $3)',
        [randomUUID(), 'KH001', 'Khác'],
      ),
    ).rejects.toMatchObject({
      driverError: { constraint: 'customers_code_unique' },
    });
    await expectError(
      await request('', 'POST', { code: ' kh001 ', name: 'Khác' }),
      409,
      'CUSTOMER_CODE_EXISTS',
    );
    const second = await create('KH002', 'Cùng tên');
    await expectError(
      await request('/' + second.id, 'PATCH', { code: 'KH001' }),
      409,
      'CUSTOMER_CODE_EXISTS',
    );
  });

  it('searches literal code and Vietnamese name fragments with optional status', async () => {
    const active = await create('MÃ-20', '  Đại Lý 100%_\\ Miền Bắc  ');
    const inactive = await create('MÃ-10', active.name, false);
    await create('LOOKALIKE', 'Đại Lý 100XYZ Miền Bắc');
    const ids = async (q: string, status = '') => {
      const response = await request('?q=' + encodeURIComponent(q) + status);
      expect(response.status).toBe(200);
      return ((await response.json()) as { id: string }[]).map(({ id }) => id);
    };
    expect(await ids('đẠI lý 100%_\\')).toEqual([inactive.id, active.id]);
    expect(await ids('mã-', '&active=false')).toEqual([inactive.id]);
    expect(await ids('đại lý 100%_\\', '&active=true')).toEqual([active.id]);
    expect(active.name).toBe('Đại Lý 100%_\\ Miền Bắc');
  });

  it('returns structured invalid input and distinguishes missing UUIDs', async () => {
    for (const [path, method, body] of [
      ['', 'POST', { code: '  ', name: 'A' }],
      ['', 'POST', { code: 'A', name: '  ' }],
      ['', 'POST', { code: 'A', name: null }],
      ['/invalid', 'GET', undefined],
      ['?active=0', 'GET', undefined],
      ['/' + randomUUID(), 'PATCH', { codeLocked: true }],
      ['/' + randomUUID(), 'PATCH', {}],
    ] as const) {
      const response = await request(path, method, body);
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({
        code: 'CUSTOMER_INVALID_INPUT',
        issues: expect.arrayContaining([
          expect.objectContaining({
            path: expect.any(Array),
            message: expect.any(String),
          }),
        ]),
      });
    }
    expect((await request('/' + randomUUID())).status).toBe(404);
    expect(
      (await request('/' + randomUUID(), 'PATCH', { name: 'New' })).status,
    ).toBe(404);
  });

  it('returns an input error for an oversized normalized code before hitting the unique index', async () => {
    const customer = await create('é'.repeat(1024), 'Tên');
    const response = await request('/' + customer.id, 'PATCH', {
      code: 'é'.repeat(1025),
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      code: 'CUSTOMER_INVALID_INPUT',
      issues: [expect.objectContaining({ path: ['code'] })],
    });
  });

  it('creates, edits, and changes a customer status with local writes enabled', async () => {
    const customer = await create('STATUS-001', 'Đại lý');
    const path = '/' + customer.id;
    const edit = await request(path, 'PATCH', { name: 'Đại lý mới' });
    expect(edit.status).toBe(200);
    expect(await edit.json()).toMatchObject({ id: customer.id, name: 'Đại lý mới' });

    for (const isActive of [false, true]) {
      const change = await request(path, 'PATCH', { isActive });
      expect(change.status).toBe(200);
      expect(await change.json()).toMatchObject({ id: customer.id, isActive });
    }

    expect(await (await request(path)).json()).toMatchObject({
      id: customer.id,
      name: 'Đại lý mới',
      isActive: true,
    });
  });

  it.each([
    ['code changes', 'CUSTOMER_CODE_CHANGED'],
    ['customer becomes inactive', 'CUSTOMER_INACTIVE'],
  ])(
    'rejects first use when %s before the lock is acquired',
    async (scenario, errorCode) => {
      const customer = await create('BEFORE-' + errorCode);
      await withLockedTransaction(database, async (first) => {
        await first.manager.update(
          Customer,
          customer.id,
          scenario === 'code changes'
            ? { code: 'RENAMED' }
            : { isActive: false },
        );
        const use = database.transaction((manager) =>
          service.markUsed(manager, customer.id, customer.code),
        );
        const outcome = expect(use).rejects.toMatchObject({
          response: { code: errorCode },
        });
        await expectBlockedBy(database, first);
        await first.commitTransaction();
        await outcome;
      });
      expect(
        (
          await database
            .getRepository(Customer)
            .findOneByOrFail({ id: customer.id })
        ).usedAt,
      ).toBeNull();
    },
  );

  it('blocks a waiting code edit after first use, retaining the same UUID on later changes', async () => {
    const customer = await create('USED');
    await withLockedTransaction(database, async (first) => {
      await service.markUsed(first.manager, customer.id, customer.code);
      const edit = request('/' + customer.id, 'PATCH', { code: 'CHANGED' });
      await expectBlockedBy(database, first);
      await first.commitTransaction();
      await expectError(await edit, 409, 'CUSTOMER_CODE_LOCKED');
    });

    const sameCode = await request('/' + customer.id, 'PATCH', {
      code: ' used ',
      name: 'New name',
      isActive: false,
    });
    expect(sameCode.status).toBe(200);
    expect(await sameCode.json()).toMatchObject({
      id: customer.id,
      code: 'USED',
      name: 'New name',
      isActive: false,
      codeLocked: true,
    });
    await expect(
      database.transaction((manager) =>
        service.markUsed(manager, customer.id, customer.code),
      ),
    ).rejects.toMatchObject({ response: { code: 'CUSTOMER_INACTIVE' } });
    const reactivate = await request('/' + customer.id, 'PATCH', {
      isActive: true,
    });
    expect(await reactivate.json()).toMatchObject({
      id: customer.id,
      isActive: true,
      codeLocked: true,
    });
  });

  it('rolls back the first use and retains the timestamp on subsequent committed uses', async () => {
    const customer = await create('ROLLBACK');
    await withLockedTransaction(database, async (first) => {
      await service.markUsed(first.manager, customer.id, customer.code);
    });
    const edit = await request('/' + customer.id, 'PATCH', {
      code: ' UPDATED ',
      isActive: false,
    });
    expect(edit.status).toBe(200);
    expect(await edit.json()).toMatchObject({
      id: customer.id,
      code: 'UPDATED',
      codeLocked: false,
    });
    expect(
      (
        await request('/' + customer.id, 'PATCH', {
          code: 'FINAL',
          isActive: true,
        })
      ).status,
    ).toBe(200);

    const firstUse = await database.transaction((manager) =>
      service.markUsed(manager, customer.id, 'FINAL'),
    );
    expect(firstUse.usedAt).toBeInstanceOf(Date);
    // Persist a distinct timestamp so the assertion cannot pass due to millisecond resolution.
    const timestamp = new Date('2026-12-14T00:00:00Z');
    await database
      .getRepository(Customer)
      .update(customer.id, { usedAt: timestamp });
    const nextUse = await database.transaction((manager) =>
      service.markUsed(manager, customer.id, 'FINAL'),
    );
    expect(nextUse.usedAt).toEqual(timestamp);
    expect(
      (
        await database
          .getRepository(Customer)
          .findOneByOrFail({ id: customer.id })
      ).usedAt,
    ).toEqual(timestamp);
  });
});
