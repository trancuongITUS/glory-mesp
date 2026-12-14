import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { DataSource } from 'typeorm';
import { validateEnvironment } from '../src/config/environment.js';
import { Currency } from '../src/currencies/currency.entity.js';
import { databaseOptions } from '../src/database/database-options.js';

export function currencyTestDatabase() {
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

  const options = { ...databaseOptions(settings), entities: [Currency] };
  return new DataSource(options);
}
