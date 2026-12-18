import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { type INestApplication, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { environmentConfig } from '../src/config/environment.js';
import { Currency } from '../src/currencies/currency.entity.js';
import { Customer } from '../src/customers/customer.entity.js';
import { CustomerModule } from '../src/customers/customer.module.js';
import { DeliveryAddress } from '../src/customers/delivery-addresses/delivery-address.entity.js';
import { UnitOfMeasure } from '../src/units-of-measure/unit-of-measure.entity.js';
import {
  expectBlockedBy,
  openIntegrationDatabase,
  withLockedTransaction,
} from './integration-database.js';

const migration = 'CreateDeliveryAddresses1797465600000';
const runtime = { NODE_ENV: 'test', MESP_CUSTOMER_LOCAL_WRITES: true };
const customers = '/api/customers';
let integration:
  Awaited<ReturnType<typeof openIntegrationDatabase>> | undefined;
let database: DataSource;
let app: INestApplication | undefined;
let url: string;

function request(path: string, method = 'GET', body?: unknown) {
  return fetch(url + path, {
    method,
    headers:
      body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function addresses(customerId: string) {
  return `${customers}/${customerId}/delivery-addresses`;
}

async function createCustomer(code: string) {
  const response = await request(customers, 'POST', { code, name: code });
  expect(response.status).toBe(201);
  return (await response.json()).id as string;
}

async function createAddress(
  customerId: string,
  address: string,
  options = {},
) {
  const response = await request(addresses(customerId), 'POST', {
    address,
    ...options,
  });
  expect(response.status).toBe(201);
  return (await response.json()) as DeliveryAddress;
}

async function list(customerId: string, query = '') {
  const response = await request(addresses(customerId) + query);
  expect(response.status).toBe(200);
  return (await response.json()) as DeliveryAddress[];
}

beforeAll(async () => {
  integration = await openIntegrationDatabase();
  database = integration.database;
  expect((await database.runMigrations()).map(({ name }) => name)).toEqual([
    'Baseline1796947200000',
    'CreateCurrencies1797206400000',
    'CreateCustomers1797292800000',
    'CreateUnitsOfMeasure1797379200000',
    migration,
  ]);
  expect(await database.getRepository(DeliveryAddress).count()).toBe(0);
  expect(await database.runMigrations()).toEqual([]);

  await database.undoLastMigration();
  const existing = {
    id: randomUUID(),
    code: 'UPGRADE',
    name: 'Khách cũ',
    isActive: true,
    usedAt: null,
  };
  await database.getRepository(Customer).insert(existing);
  const currencies = await database
    .getRepository(Currency)
    .find({ order: { code: 'ASC' } });
  const units = await database
    .getRepository(UnitOfMeasure)
    .find({ order: { code: 'ASC' } });
  expect((await database.runMigrations()).map(({ name }) => name)).toEqual([
    migration,
  ]);
  const insert = (customerId: string, address: string) =>
    database.query(
      'INSERT INTO delivery_addresses (id, customer_id, address) VALUES ($1, $2, $3)',
      [randomUUID(), customerId, address],
    );
  await insert(existing.id, 'Cùng địa chỉ');
  await insert(existing.id, 'Cùng địa chỉ');
  expect(await database.getRepository(DeliveryAddress).count()).toBe(2);
  await expect(insert(randomUUID(), 'Địa chỉ')).rejects.toMatchObject({
    driverError: { code: '23503' },
  });
  for (const blank of ['', '\t\n\u00a0\u2003']) {
    await expect(insert(existing.id, blank)).rejects.toMatchObject({
      driverError: { code: '23514' },
    });
  }
  await expect(
    database.getRepository(Customer).delete(existing.id),
  ).rejects.toMatchObject({
    driverError: { constraint: 'delivery_addresses_customer_fk' },
  });

  await database.undoLastMigration();
  expect(
    await database.query(
      "SELECT to_regclass('public.delivery_addresses') AS relation",
    ),
  ).toEqual([{ relation: null }]);
  expect(
    await database.getRepository(Customer).findOneBy({ id: existing.id }),
  ).toEqual(existing);
  expect(
    await database.getRepository(Currency).find({ order: { code: 'ASC' } }),
  ).toEqual(currencies);
  expect(
    await database
      .getRepository(UnitOfMeasure)
      .find({ order: { code: 'ASC' } }),
  ).toEqual(units);
  expect((await database.runMigrations()).map(({ name }) => name)).toEqual([
    migration,
  ]);
  expect(await database.getRepository(DeliveryAddress).count()).toBe(0);
  expect(await database.showMigrations()).toBe(false);

  app = await NestFactory.create(
    {
      module: class DeliveryAddressHttpTestModule {},
      imports: [
        TypeOrmModule.forRoot(database.options),
        {
          module: class DeliveryAddressRuntimeConfig {},
          global: true,
          providers: [{ provide: environmentConfig.KEY, useValue: runtime }],
          exports: [environmentConfig.KEY],
        },
        CustomerModule,
      ],
    },
    { logger: false, abortOnError: false },
  );
  app.setGlobalPrefix('api');
  await app.listen(0, '127.0.0.1');
  url = await app.getUrl();
}, 20_000);

afterAll(async () => {
  try {
    await app?.close();
  } finally {
    await integration?.close();
  }
});

it('guards both reads and writes with the local customer flag and environment', async () => {
  const customerId = await createCustomer('GUARD');
  const point = await createAddress(customerId, 'Địa chỉ riêng');
  const path = addresses(customerId);
  try {
    for (const [environment, flag] of [
      ['test', false],
      ['production', true],
    ] as const) {
      Object.assign(runtime, {
        NODE_ENV: environment,
        MESP_CUSTOMER_LOCAL_WRITES: flag,
      });
      for (const [target, method, body] of [
        [path, 'GET', undefined],
        [path + '?selectable=true', 'GET', undefined],
        [`${path}/${point.id}`, 'GET', undefined],
        [path, 'POST', { address: 'Khác' }],
        [`${path}/${point.id}`, 'PATCH', { address: 'Khác' }],
      ] as const) {
        expect((await request(target, method, body)).status).toBe(403);
      }
    }
  } finally {
    Object.assign(runtime, {
      NODE_ENV: 'test',
      MESP_CUSTOMER_LOCAL_WRITES: true,
    });
  }
  expect(await list(customerId)).toEqual([point]);
});

it('manages duplicate addresses by ID and isolates searches and updates by customer', async () => {
  const a = await createCustomer('ADDRESS-A');
  const b = await createCustomer('ADDRESS-B');
  const first = await createAddress(a, '  Kho Hà Nội 100%_\\  ', {
    recipientName: '  Đại Lý  ',
    contactInfo: '  Gọi lễ tân / máy lẻ 2  ',
  });
  const second = await createAddress(a, first.address, { isActive: false });
  const foreign = await createAddress(b, first.address, {
    contactInfo: first.contactInfo,
  });
  await createAddress(a, 'Kho Hà Nội 100XYZ', { isActive: false });
  expect(first).toEqual({
    id: expect.any(String),
    customerId: a,
    address: 'Kho Hà Nội 100%_\\',
    recipientName: 'Đại Lý',
    contactInfo: 'Gọi lễ tân / máy lẻ 2',
    isActive: true,
  });
  expect(second).toMatchObject({ recipientName: null, contactInfo: null });
  expect(second.id).not.toBe(first.id);

  const search = '?q=' + encodeURIComponent('HÀ NỘI 100%_\\');
  expect((await list(a, search)).map(({ id }) => id)).toEqual(
    [first.id, second.id].sort(),
  );
  expect(await list(a, search + '&active=false')).toEqual([second]);
  expect(await list(a, search + '&active=true')).toEqual([first]);
  expect(await list(a, '?q=' + encodeURIComponent('đẠI lý'))).toEqual([first]);
  expect(await list(a, '?q=' + encodeURIComponent('LỄ TÂN'))).toEqual([first]);
  expect(await list(b, search)).toEqual([foreign]);
  expect(await list(a, '?selectable=true')).toEqual([first]);

  const path = `${addresses(a)}/${first.id}`;
  expect((await request(`${addresses(b)}/${first.id}`)).status).toBe(404);
  expect(
    (
      await request(`${addresses(b)}/${first.id}`, 'PATCH', {
        address: 'Cross',
      })
    ).status,
  ).toBe(404);
  expect(
    await database.getRepository(DeliveryAddress).findOneBy({ id: first.id }),
  ).toEqual(first);
  const edit = await request(path, 'PATCH', {
    contactInfo: null,
    recipientName: '  ',
    address: ' Kho mới ',
  });
  expect(edit.status).toBe(200);
  expect(await edit.json()).toEqual({
    ...first,
    address: 'Kho mới',
    recipientName: null,
    contactInfo: null,
  });

  for (const [target, method, body] of [
    [addresses('bad'), 'GET', undefined],
    [addresses(a) + '/bad', 'GET', undefined],
    [addresses(a) + '?selectable=true&active=false', 'GET', undefined],
    [addresses(a), 'POST', { address: ' \t ' }],
    [addresses(a), 'POST', { address: 'A', customerId: b }],
    [path, 'PATCH', { id: first.id }],
    [path, 'PATCH', {}],
  ] as const) {
    const invalid = await request(target, method, body);
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({
      code: 'DELIVERY_ADDRESS_INVALID_INPUT',
    });
  }
  expect((await request(addresses(randomUUID()))).status).toBe(404);
  expect((await request(path, 'DELETE')).status).toBe(404);
});

it('waits for the customer lock, rejects writes after deactivation and retains management reads', async () => {
  const id = await createCustomer('FIRST-CUSTOMER');
  const active = await createAddress(id, 'Kho A');
  const inactive = await createAddress(id, 'Kho B', { isActive: false });
  await withLockedTransaction(database, async (first) => {
    await first.manager.update(Customer, id, { isActive: false });
    const pending = request(addresses(id), 'POST', { address: 'Kho C' });
    try {
      await expectBlockedBy(database, first);
      await first.commitTransaction();
    } finally {
      if (first.isTransactionActive) await first.rollbackTransaction();
      const response = await pending;
      expect(response.status).toBe(409);
      expect(await response.json()).toMatchObject({
        code: 'CUSTOMER_INACTIVE',
      });
    }
  });
  const path = `${addresses(id)}/${active.id}`;
  expect(await list(id)).toEqual([active, inactive]);
  expect(await list(id, '?selectable=true')).toEqual([]);
  expect(await (await request(path)).json()).toEqual(active);
  expect((await request(path, 'PATCH', { isActive: false })).status).toBe(409);
  expect(
    (
      await request(`${addresses(id)}/${randomUUID()}`, 'PATCH', {
        isActive: true,
      })
    ).status,
  ).toBe(404);
  const reactivated = await request(`${customers}/${id}`, 'PATCH', {
    isActive: true,
    code: 'RENAMED',
  });
  expect(reactivated.status).toBe(200);
  expect(await reactivated.json()).toMatchObject({
    code: 'RENAMED',
    codeLocked: false,
  });
  expect(await list(id, '?selectable=true')).toEqual([active]);
  const activate = await request(`${addresses(id)}/${inactive.id}`, 'PATCH', {
    isActive: true,
  });
  expect(activate.status).toBe(200);
  expect(await list(id, '?selectable=true')).toEqual([
    active,
    { ...inactive, isActive: true },
  ]);
});

it('retains an address change ordered before customer deactivation and preserves rolled-back state', async () => {
  const id = await createCustomer('FIRST-ADDRESS');
  const point = await createAddress(id, 'Kho A');
  const path = `${addresses(id)}/${point.id}`;

  // Hold only the dependent row so the HTTP write acquires the customer lock first.
  await withLockedTransaction(database, async (blocker) => {
    await blocker.manager.update(DeliveryAddress, point.id, {
      address: 'Rolled back',
    });
    const edit = request(path, 'PATCH', { address: 'Kho mới' });
    let deactivate: Promise<Response> | undefined;
    try {
      await expectBlockedBy(database, blocker);
      const [{ pid }] = await blocker.query('SELECT pg_backend_pid() AS pid');
      deactivate = request(`${customers}/${id}`, 'PATCH', { isActive: false });
      await expect
        .poll(async () => {
          const [{ chained }] = await database.query(
            `SELECT EXISTS (
            SELECT 1 FROM pg_stat_activity address_writer
            WHERE $1 = ANY(pg_blocking_pids(address_writer.pid))
              AND EXISTS (
                SELECT 1 FROM pg_stat_activity customer_writer
                WHERE address_writer.pid = ANY(pg_blocking_pids(customer_writer.pid))
              )
          ) AS chained`,
            [pid],
          );
          return chained;
        })
        .toBe(true);
    } finally {
      await blocker.rollbackTransaction();
      expect((await edit).status).toBe(200);
      expect((await deactivate)?.status).toBe(200);
    }
  });
  expect(await list(id)).toEqual([{ ...point, address: 'Kho mới' }]);
  expect(await list(id, '?selectable=true')).toEqual([]);
  expect(
    await database.getRepository(Customer).findOneBy({ id }),
  ).toMatchObject({ code: 'FIRST-ADDRESS', usedAt: null, isActive: false });
});

it('returns a generic database error and logs no address parameters', async () => {
  const id = await createCustomer('PRIVATE-ERROR');
  const marker = 'Synthetic private contact';
  await database.query(`
    ALTER TABLE delivery_addresses ADD CONSTRAINT delivery_addresses_test_error
      CHECK (contact_info IS DISTINCT FROM 'Synthetic private contact')
  `);
  const log = vi
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => undefined);
  try {
    const response = await request(addresses(id), 'POST', {
      address: 'Kho lỗi',
      contactInfo: marker,
    });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      statusCode: 500,
      message: 'Internal Server Error',
    });
    expect(log.mock.calls).toEqual([
      ['Delivery address database query failed'],
    ]);
    expect(await list(id)).toEqual([]);
  } finally {
    log.mockRestore();
    await database.query(
      'ALTER TABLE delivery_addresses DROP CONSTRAINT delivery_addresses_test_error',
    );
  }
});
