import { describe, expect, it } from 'vitest';
import { validateEnvironment } from './environment.js';

const databaseEnvironment = {
  POSTGRES_HOST: '127.0.0.1',
  POSTGRES_DB: 'mesp_test',
  POSTGRES_USER: 'mesp_test',
  POSTGRES_PASSWORD: 'test-only-placeholder',
};

describe('validateEnvironment', () => {
  it('supplies default ports', () => {
    expect(validateEnvironment(databaseEnvironment)).toMatchObject({
      PORT: 3000,
      POSTGRES_PORT: 5433,
    });
  });

  it('converts configured ports to numbers', () => {
    expect(
      validateEnvironment({ ...databaseEnvironment, PORT: '4000', POSTGRES_PORT: '5432' }),
    ).toMatchObject({ PORT: 4000, POSTGRES_PORT: 5432 });
  });

  it('rejects invalid ports and a blank database password', () => {
    expect(() =>
      validateEnvironment({ ...databaseEnvironment, POSTGRES_PORT: '65536', POSTGRES_PASSWORD: '' }),
    ).toThrow('Missing or invalid environment variables: POSTGRES_PORT, POSTGRES_PASSWORD');
  });

  it('reports invalid variable names without including configured values', () => {
    expect(() =>
      validateEnvironment({ ...databaseEnvironment, CORS_ORIGIN: 'not-an-origin' }),
    ).toThrow(/^Missing or invalid environment variables: CORS_ORIGIN$/);
  });
});
