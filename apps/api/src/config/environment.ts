import { registerAs } from '@nestjs/config';
import { z } from 'zod';

const port = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.int().min(1).max(65535));

const writeFlag = z.enum(['true', 'false']).default('false').transform((value) => value === 'true');

const environmentSchema = z.object({
  NODE_ENV: z.string().optional(),
  MESP_CUSTOMER_LOCAL_WRITES: writeFlag,
  MESP_UOM_LOCAL_WRITES: writeFlag,
  PORT: port.default(3000),
  CORS_ORIGIN: z
    .url({ protocol: /^https?$/ })
    .transform((url) => new URL(url).origin)
    .optional(),
  POSTGRES_HOST: z.string().trim().min(1),
  POSTGRES_PORT: port.default(5433),
  POSTGRES_DB: z.string().trim().min(1),
  POSTGRES_USER: z.string().trim().min(1),
  POSTGRES_PASSWORD: z.string().refine((password) => password.trim().length > 0),
});

export type Environment = z.infer<typeof environmentSchema>;

export type CatalogueWriteFlag = 'MESP_CUSTOMER_LOCAL_WRITES' | 'MESP_UOM_LOCAL_WRITES';

export function localWritesEnabled(environment: Environment, flag: CatalogueWriteFlag) {
  return (
    (environment.NODE_ENV === 'development' || environment.NODE_ENV === 'test') &&
    environment[flag]
  );
}

export function validateEnvironment(environment: Record<string, unknown>): Environment {
  const result = environmentSchema.safeParse(environment);

  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join('.'));
    throw new Error(`Missing or invalid environment variables: ${fields.join(', ')}`);
  }

  return result.data;
}

export const environmentConfig = registerAs('runtime', () => validateEnvironment(process.env));
