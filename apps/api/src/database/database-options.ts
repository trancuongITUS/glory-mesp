import type { DataSourceOptions } from 'typeorm';
import type { Environment } from '../config/environment.js';
import { Baseline1796947200000 } from './migrations/1796947200000-baseline.js';
import { CreateCurrencies1797206400000 } from './migrations/1797206400000-create-currencies.js';
import { CreateCustomers1797292800000 } from './migrations/1797292800000-create-customers.js';
import { CreateUnitsOfMeasure1797379200000 } from './migrations/1797379200000-create-units-of-measure.js';
import { CreateDeliveryAddresses1797465600000 } from './migrations/1797465600000-create-delivery-addresses.js';

export function databaseOptions(environment: Environment): DataSourceOptions {
  return {
    type: 'postgres',
    host: environment.POSTGRES_HOST,
    port: environment.POSTGRES_PORT,
    database: environment.POSTGRES_DB,
    username: environment.POSTGRES_USER,
    password: environment.POSTGRES_PASSWORD,
    connectTimeoutMS: 3_000,
    synchronize: false,
    migrationsRun: false,
    installExtensions: false,
    migrations: [
      Baseline1796947200000,
      CreateCurrencies1797206400000,
      CreateCustomers1797292800000,
      CreateUnitsOfMeasure1797379200000,
      CreateDeliveryAddresses1797465600000,
    ],
  };
}
