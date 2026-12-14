import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { isCurrentCurrencyCode } from './iso-4217.js';

const currencyCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/);
const postgresText = z
  .string()
  .trim()
  .refine((value) => !value.includes('\0'));
const currencyFields = {
  code: currencyCode,
  name: postgresText.refine((name) => name.length > 0),
  decimalPlaces: z.int().min(0).max(6),
  isActive: z.boolean().optional(),
};

export const createCurrencySchema = z.strictObject({
  ...currencyFields,
  code: currencyCode.refine(isCurrentCurrencyCode),
});
export const updateCurrencySchema = z
  .strictObject(currencyFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0);
export const currencyQuerySchema = z.strictObject({
  q: postgresText.optional(),
  active: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});
export const currencyIdSchema = z.uuid();

export type CreateCurrency = z.infer<typeof createCurrencySchema>;
export type UpdateCurrency = z.infer<typeof updateCurrencySchema>;
export type CurrencyQuery = z.infer<typeof currencyQuerySchema>;

export function parseCurrencyInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new BadRequestException({
      code: 'CURRENCY_INVALID_INPUT',
      message: 'Invalid currency input',
      issues: result.error.issues.map(({ path, message }) => ({
        path,
        message,
      })),
    });
  }
  return result.data;
}
