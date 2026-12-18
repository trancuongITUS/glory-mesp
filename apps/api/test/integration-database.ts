import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { DataSource, type QueryRunner } from 'typeorm';
import { expect } from 'vitest';
import { validateEnvironment } from '../src/config/environment.js';
import { Currency } from '../src/currencies/currency.entity.js';
import { Customer } from '../src/customers/customer.entity.js';
import { DeliveryAddress } from '../src/customers/delivery-addresses/delivery-address.entity.js';
import { databaseOptions } from '../src/database/database-options.js';
import { UnitOfMeasure } from '../src/units-of-measure/unit-of-measure.entity.js';

function integrationDatabase() {
  const keys = ['HOST', 'PORT', 'DB', 'USER', 'PASSWORD'] as const;
  const environment = Object.fromEntries(
    keys.map((key) => {
      const testKey = `TEST_POSTGRES_${key}`;
      const value = process.env[testKey];
      if (!value?.trim())
        throw new Error(`Missing ${testKey} for PostgreSQL integration tests.`);
      return [`POSTGRES_${key}`, value];
    }),
  );
  const settings = validateEnvironment(environment);

  const applicationDatabases = [
    'mesp-local',
    process.env.POSTGRES_DB?.trim(),
    ...['.env', 'apps/api/.env']
      .filter(existsSync)
      .map((file) => parseEnv(readFileSync(file, 'utf8')).POSTGRES_DB?.trim()),
  ];
  if (
    !/_test$/.test(settings.POSTGRES_DB) ||
    applicationDatabases.includes(settings.POSTGRES_DB)
  ) {
    throw new Error(
      'TEST_POSTGRES_DB must end in _test and differ from the application database.',
    );
  }

  const options = {
    ...databaseOptions(settings),
    entities: [Currency, Customer, UnitOfMeasure, DeliveryAddress],
  };
  return new DataSource(options);
}

export async function openIntegrationDatabase() {
  const database = integrationDatabase();
  await database.initialize();
  const lock = database.createQueryRunner();
  try {
    const [{ locked }] = await lock.query(
      "SELECT pg_try_advisory_lock(hashtext('mesp:currency-integration')) AS locked",
    );
    if (!locked) {
      throw new Error(
        'The integration database is already in use by another test run.',
      );
    }
    const relations = await lock.query(
      "SELECT 1 FROM pg_class WHERE relnamespace = 'public'::regnamespace",
    );
    if (relations.length !== 0) {
      throw new Error(
        'The integration database must have an empty public schema.',
      );
    }
  } catch (error) {
    try {
      await lock.release();
    } finally {
      await database.destroy();
    }
    throw error;
  }

  return {
    database,
    async close() {
      try {
        await lock.query(
          'DROP TABLE IF EXISTS public.delivery_addresses, public.units_of_measure, public.customers, public.currencies, public.migrations',
        );
      } finally {
        try {
          await lock.release();
        } finally {
          await database.destroy();
        }
      }
    },
  };
}

export async function withLockedTransaction(
  database: DataSource,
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

export async function expectBlockedBy(
  database: DataSource,
  transaction: QueryRunner,
) {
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
