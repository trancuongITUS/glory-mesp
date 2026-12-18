import { Buffer } from 'node:buffer';
import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';

const maxCodeBytes = 2048;
export const postgresText = z
  .string()
  .trim()
  .refine((value) => !value.includes('\0') && !/[\uD800-\uDFFF]/u.test(value), {
    message: 'Text must be valid Unicode and cannot contain NUL',
  });
const requiredText = postgresText.refine((value) => value.length > 0);
const customerFields = {
  code: requiredText
    .transform((value) => value.toUpperCase())
    .refine((value) => Buffer.byteLength(value, 'utf8') <= maxCodeBytes, {
      message: `Code cannot exceed ${maxCodeBytes} UTF-8 bytes after normalization`,
    }),
  name: requiredText,
  isActive: z.boolean().optional(),
};

export const createCustomerSchema = z.strictObject(customerFields);
export const updateCustomerSchema = z
  .strictObject(customerFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0);
export const customerQuerySchema = z.strictObject({
  q: postgresText.optional(),
  active: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});
export const customerIdSchema = z.uuid();

export type CreateCustomer = z.infer<typeof createCustomerSchema>;
export type UpdateCustomer = z.infer<typeof updateCustomerSchema>;
export type CustomerQuery = z.infer<typeof customerQuerySchema>;

export function parseCustomerInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new BadRequestException({
      code: 'CUSTOMER_INVALID_INPUT',
      message: 'Invalid customer input',
      issues: result.error.issues.map(({ path, message }) => ({
        path,
        message,
      })),
    });
  }
  return result.data;
}
