import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  environmentConfig,
  validateEnvironment,
} from '../src/config/environment.js';
import { Currency } from '../src/currencies/currency.entity.js';
import { Customer } from '../src/customers/customer.entity.js';
import { CustomerModule } from '../src/customers/customer.module.js';
import { UnitOfMeasure } from '../src/units-of-measure/unit-of-measure.entity.js';
import { UnitOfMeasureModule } from '../src/units-of-measure/unit-of-measure.module.js';
import { UnitOfMeasureService } from '../src/units-of-measure/unit-of-measure.service.js';
import {
  expectBlockedBy,
  openIntegrationDatabase,
  withLockedTransaction,
} from './integration-database.js';

const testEnvironment = {
  POSTGRES_HOST: '127.0.0.1',
  POSTGRES_DB: 'test',
  POSTGRES_USER: 'test',
  POSTGRES_PASSWORD: 'test',
  NODE_ENV: 'test',
};
const localWrites = validateEnvironment({
  ...testEnvironment,
  MESP_UOM_LOCAL_WRITES: 'true',
});
const runtime = { ...localWrites };
const migration = 'CreateUnitsOfMeasure1797379200000';
const seedNames = {
  CM: 'Centimét',
  CM2: 'Centimét vuông',
  CM3: 'Centimét khối',
  G: 'Gam',
  KG: 'Kilogram',
  KM: 'Kilômét',
  L: 'Lít',
  M: 'Mét',
  M2: 'Mét vuông',
  M3: 'Mét khối',
  MG: 'Miligam',
  ML: 'Mililít',
  MM: 'Milimét',
  MM2: 'Milimét vuông',
  T: 'Tấn',
};

let integration:
  Awaited<ReturnType<typeof openIntegrationDatabase>> | undefined;
let database: DataSource;
let app: INestApplication | undefined;
let service: UnitOfMeasureService;
let baseUrl: string;

const units = () => database.getRepository(UnitOfMeasure);
const seeds = () =>
  units().find({ where: { isBuiltIn: true }, order: { code: 'ASC' } });

function request(
  path = '',
  method = 'GET',
  body?: unknown,
  catalogue = 'units-of-measure',
) {
  return fetch(`${baseUrl}/api/${catalogue}${path}`, {
    method,
    headers:
      body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

type UnitResponse = Pick<
  UnitOfMeasure,
  'id' | 'code' | 'name' | 'isActive' | 'isBuiltIn'
> & {
  codeLocked: boolean;
};

async function create(
  code: string,
  name = code,
  isActive?: boolean,
): Promise<UnitResponse> {
  const response = await request('', 'POST', { code, name, isActive });
  expect(response.status).toBe(201);
  return response.json();
}

async function expectConflict(response: Response, code: string) {
  expect(response.status).toBe(409);
  expect(await response.json()).toMatchObject({ code });
}

beforeAll(async () => {
  integration = await openIntegrationDatabase();
  database = integration.database;
  expect((await database.runMigrations()).map(({ name }) => name)).toEqual([
    'Baseline1796947200000',
    'CreateCurrencies1797206400000',
    'CreateCustomers1797292800000',
    migration,
    'CreateDeliveryAddresses1797465600000',
  ]);
  const originalSeeds = await seeds();
  expect(originalSeeds).toEqual(
    Object.entries(seedNames).map(([code, name]) => ({
      id: expect.stringMatching(/^[\da-f-]{36}$/),
      code,
      name,
      isBuiltIn: true,
      isActive: true,
      usedAt: null,
    })),
  );
  expect(new Set(originalSeeds.map(({ id }) => id)).size).toBe(15);

  await database.undoLastMigration();
  await database.undoLastMigration();
  expect(
    await database.query(
      "SELECT to_regclass('public.units_of_measure') AS relation",
    ),
  ).toEqual([{ relation: null }]);
  const customers = database.getRepository(Customer);
  const currencies = database.getRepository(Currency);
  const existing = await customers.save({
    id: randomUUID(),
    code: 'OLD',
    name: 'Khách cũ',
    isActive: false,
    usedAt: null,
  });
  await currencies.update({ code: 'USD' }, { name: 'Tên cũ', isActive: false });
  const oldCurrencies = await currencies.find({ order: { code: 'ASC' } });
  expect((await database.runMigrations()).map(({ name }) => name)).toEqual([
    migration,
    'CreateDeliveryAddresses1797465600000',
  ]);
  expect(await seeds()).toEqual(originalSeeds);
  expect(await customers.find()).toEqual([existing]);
  expect(await currencies.find({ order: { code: 'ASC' } })).toEqual(
    oldCurrencies,
  );
  expect(await database.showMigrations()).toBe(false);

  app = await NestFactory.create(
    {
      module: class UnitHttpTestModule {},
      imports: [
        TypeOrmModule.forRoot(database.options),
        {
          module: class RuntimeConfig {},
          global: true,
          providers: [{ provide: environmentConfig.KEY, useValue: runtime }],
          exports: [environmentConfig.KEY],
        },
        CustomerModule,
        UnitOfMeasureModule,
      ],
    },
    { logger: false, abortOnError: false },
  );
  app.setGlobalPrefix('api');
  await app.listen(0, '127.0.0.1');
  baseUrl = await app.getUrl();
  service = app.get(UnitOfMeasureService);
}, 20_000);

afterAll(async () => {
  try {
    await app?.close();
  } finally {
    await integration?.close();
  }
});

it('seeds exactly the built-ins, protects them on HTTP and retains data when rerunning migrations', async () => {
  const original = await seeds();
  const rows: UnitResponse[] = await (await request()).json();
  expect(rows).toEqual(
    original.map(({ id, code, name }) => ({
      id,
      code,
      name,
      isActive: true,
      isBuiltIn: true,
      codeLocked: true,
    })),
  );
  const metres: UnitResponse[] = await (await request('?q=m%C3%89T')).json();
  expect(
    ['M', 'M2', 'M3'].every((code) => metres.some((row) => row.code === code)),
  ).toBe(true);
  expect(
    new Set(
      rows
        .filter(({ code }) => ['M', 'M2', 'M3'].includes(code))
        .map(({ id }) => id),
    ).size,
  ).toBe(3);
  const kg = original.find(({ code }) => code === 'KG')!;
  for (const patch of [
    { code: 'KG' },
    { code: 'Z' },
    { name: 'Kilo' },
    { isActive: false },
  ]) {
    await expectConflict(
      await request('/' + kg.id, 'PATCH', patch),
      'UOM_BUILT_IN',
    );
    expect(await units().findOneBy({ id: kg.id })).toEqual(kg);
  }
  expect(
    (await request('/' + kg.id, 'PATCH', { isBuiltIn: false })).status,
  ).toBe(400);
  expect((await request('/' + kg.id, 'DELETE')).status).toBe(404);
  await expectConflict(
    await request('', 'POST', { code: ' kg ', name: 'Kilo' }),
    'UOM_CODE_EXISTS',
  );
  await database.transaction((manager) =>
    service.markUsed(manager, [{ id: kg.id, expectedCode: 'KG' }]),
  );
  expect(await seeds()).toEqual(original);

  for (const [code, name] of [
    ['CAI', 'Cái'],
    ['BO', 'Bộ'],
    ['HOP', 'Hộp'],
    ['THUNG', 'Thùng'],
  ]) {
    expect(await create(code.toLowerCase(), name)).toMatchObject({
      code,
      name,
      isBuiltIn: false,
    });
  }
  const snapshot = await units().find({ order: { code: 'ASC' } });
  expect(await database.runMigrations()).toEqual([]);
  expect(await units().find({ order: { code: 'ASC' } })).toEqual(snapshot);
});

it('enforces constraints and rejects invalid input without writing', async () => {
  for (const [code, name, builtIn, constraint] of [
    [' ZZ', 'Hộp', false, 'units_of_measure_code_format'],
    ['zz', 'Hộp', false, 'units_of_measure_code_format'],
    ['', 'Hộp', false, 'units_of_measure_code_format'],
    ['ZZ', '\t', false, 'units_of_measure_name_format'],
    ['ZZ', 'Hộp', true, 'units_of_measure_builtin_active'],
    ['KG', 'Hộp', false, 'units_of_measure_code_unique'],
  ]) {
    await expect(
      database.query(
        'INSERT INTO units_of_measure (id, code, name, is_builtin, is_active) VALUES ($1,$2,$3,$4,false)',
        [randomUUID(), code, name, builtIn],
      ),
    ).rejects.toMatchObject({ driverError: { constraint } });
  }
  const before = await units().count();
  for (const fields of [
    { code: '  ' },
    { name: ' ' },
    { isActive: 'true' },
    { name: 'A\0' },
    { isBuiltIn: true },
    { id: randomUUID() },
    { usedAt: null },
    { codeLocked: false },
  ]) {
    expect(
      (await request('', 'POST', { code: 'BAD', name: 'Bad', ...fields }))
        .status,
    ).toBe(400);
  }
  for (const path of ['/invalid', '?active=0', '?q=A&q=B', '?unknown=1']) {
    expect((await request(path)).status).toBe(400);
  }
  const missing = '/' + randomUUID();
  expect((await request(missing, 'PATCH', {})).status).toBe(400);
  expect((await request(missing, 'PATCH', { name: 'Valid' })).status).toBe(404);
  expect((await request(missing)).status).toBe(404);
  expect(await units().count()).toBe(before);
});

it('keeps reserved codes across states and escapes literal search while editing unused units', async () => {
  const responses = await Promise.all(
    [' RACE', 'race '].map((code) =>
      request('', 'POST', { code, name: 'Đóng gói 10%_\\' }),
    ),
  );
  expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
  await expectConflict(
    responses.find(({ status }) => status === 409)!,
    'UOM_CODE_EXISTS',
  );
  const row: UnitResponse = await responses
    .find(({ status }) => status === 201)!
    .json();
  const path = '/' + row.id;
  expect(
    await (await request('?q=' + encodeURIComponent('đÓNG gói 10%_\\'))).json(),
  ).toEqual([row]);
  await expectConflict(
    await request(path, 'PATCH', { code: ' kg ' }),
    'UOM_CODE_EXISTS',
  );
  expect(await (await request(path)).json()).toEqual(row);
  expect(
    await (
      await request(path, 'PATCH', { code: ' goi5 ', isActive: false })
    ).json(),
  ).toMatchObject({
    id: row.id,
    code: 'GOI5',
    isActive: false,
    codeLocked: false,
  });
  await expectConflict(
    await request('', 'POST', { code: 'goi5', name: 'Khác' }),
    'UOM_CODE_EXISTS',
  );
  expect(await (await request('?q=goi5&active=true')).json()).toEqual([]);
  expect(await (await request('?q=goi5&active=false')).json()).toEqual([
    await (await request(path)).json(),
  ]);
  expect(
    await (await request(path, 'PATCH', { isActive: true })).json(),
  ).toMatchObject({ id: row.id, isActive: true });
});

it('allows only the selected catalogue in development/test and blocks writes in production', async () => {
  const count = await units().count();
  const oldCustomer = await database
    .getRepository(Customer)
    .findOneByOrFail({ code: 'OLD' });
  const kg = await units().findOneByOrFail({ code: 'KG' });
  try {
    for (const [mode, customerFlag, uomFlag, customerAllowed, uomAllowed] of [
      ['test', undefined, undefined, false, false],
      ['development', 'true', undefined, true, false],
      ['test', undefined, 'true', false, true],
      ['production', 'true', 'true', false, false],
    ] as const) {
      Object.assign(
        runtime,
        validateEnvironment({
          ...testEnvironment,
          NODE_ENV: mode,
          MESP_CUSTOMER_LOCAL_WRITES: customerFlag,
          MESP_UOM_LOCAL_WRITES: uomFlag,
        }),
      );
      for (const [catalogue, id, allowed] of [
        ['customers', oldCustomer.id, customerAllowed],
        ['units-of-measure', kg.id, uomAllowed],
      ] as const) {
        expect((await request('', 'GET', undefined, catalogue)).status).toBe(
          200,
        );
        // Invalid input is reachable only after the write guard allows the request.
        expect((await request('', 'POST', {}, catalogue)).status).toBe(
          allowed ? 400 : 403,
        );
        expect((await request('/' + id, 'PATCH', {}, catalogue)).status).toBe(
          allowed ? 400 : 403,
        );
      }
    }
  } finally {
    Object.assign(runtime, localWrites);
  }
  expect(await units().count()).toBe(count);
  expect(await units().findOneBy({ id: kg.id })).toEqual(kg);
  expect(
    await database.getRepository(Customer).findOneBy({ id: oldCustomer.id }),
  ).toEqual(oldCustomer);
});

it.each([
  [{ code: 'REPLACED' }, 'UOM_CODE_CHANGED'],
  [{ isActive: false }, 'UOM_INACTIVE'],
])(
  'rejects a reference waiting behind a committed %j update',
  async (patch, code) => {
    const row = await create('WAIT-' + code);
    await withLockedTransaction(database, async (first) => {
      await first.manager.update(UnitOfMeasure, row.id, patch);
      const use = database.transaction((manager) =>
        service.markUsed(manager, [{ id: row.id, expectedCode: row.code }]),
      );
      const outcome = expect(use).rejects.toMatchObject({ response: { code } });
      await expectBlockedBy(database, first);
      await first.commitTransaction();
      await outcome;
    });
    expect((await units().findOneByOrFail({ id: row.id })).usedAt).toBeNull();
  },
);

it('locks only on commit, allows name/status edits, and retains the original first use', async () => {
  const row = await create('COMMIT');
  const selections = [
    { id: row.id, expectedCode: row.code },
    { id: row.id.toUpperCase(), expectedCode: row.code },
  ];
  await expect(service.markUsed(database.manager, selections)).rejects.toThrow(
    'active transaction',
  );
  await withLockedTransaction(database, async (first) => {
    await service.markUsed(first.manager, selections);
  });
  expect((await units().findOneByOrFail({ id: row.id })).usedAt).toBeNull();
  await withLockedTransaction(database, async (first) => {
    await service.markUsed(first.manager, selections);
    const edit = request('/' + row.id, 'PATCH', { code: 'TOO-LATE' });
    await expectBlockedBy(database, first);
    await first.commitTransaction();
    await expectConflict(await edit, 'UOM_CODE_LOCKED');
  });
  const { usedAt } = await units().findOneByOrFail({ id: row.id });
  expect(usedAt).toBeInstanceOf(Date);
  for (const isActive of [false, true]) {
    expect(
      await (
        await request('/' + row.id, 'PATCH', { isActive, name: 'Tên mới' })
      ).json(),
    ).toMatchObject({
      id: row.id,
      code: row.code,
      isActive,
      name: 'Tên mới',
      codeLocked: true,
    });
  }
  await database.transaction((manager) =>
    service.markUsed(manager, selections),
  );
  expect((await units().findOneByOrFail({ id: row.id })).usedAt).toEqual(
    usedAt,
  );
});

it('validates every role and takes locks in the same UUID order for inverse input', async () => {
  const pair = [await create('PAIR-A'), await create('PAIR-B')].sort((a, b) =>
    a.id.localeCompare(b.id),
  );
  const selections = pair.map(({ id, code }) => ({ id, expectedCode: code }));
  for (const invalid of [selections[1], selections[0]]) {
    await expect(
      database.transaction((manager) =>
        service.markUsed(manager, [
          ...selections,
          { ...invalid, expectedCode: 'STALE' },
        ]),
      ),
    ).rejects.toMatchObject({ response: { code: 'UOM_CODE_CHANGED' } });
  }
  for (const { id } of pair)
    expect((await units().findOneByOrFail({ id })).usedAt).toBeNull();

  await withLockedTransaction(database, async (first) => {
    await first.manager.findOne(UnitOfMeasure, {
      where: { id: selections[0].id },
      lock: { mode: 'pessimistic_write' },
    });
    const reverse = database.transaction((manager) =>
      service.markUsed(manager, [...selections].reverse()),
    );
    await expectBlockedBy(database, first);
    await service.markUsed(first.manager, selections);
    await first.commitTransaction();
    await reverse;
  });
  for (const { id } of pair)
    expect((await units().findOneByOrFail({ id })).usedAt).toBeInstanceOf(Date);
});
