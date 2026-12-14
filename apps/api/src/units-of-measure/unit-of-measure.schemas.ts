import { Buffer } from 'node:buffer';
import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';

const maxCodeBytes = 2048;
const postgresText = z
  .string()
  .trim()
  .refine((value) => !value.includes('\0') && !/[\uD800-\uDFFF]/u.test(value), {
    message: 'Text must be valid Unicode and cannot contain NUL',
  });
const requiredText = postgresText.refine((value) => value.length > 0);
const unitOfMeasureFields = {
  code: requiredText
    .transform((value) => value.toUpperCase())
    .refine((value) => Buffer.byteLength(value, 'utf8') <= maxCodeBytes, {
      message: `Code cannot exceed ${maxCodeBytes} UTF-8 bytes after normalization`,
    }),
  name: requiredText,
  isActive: z.boolean().optional(),
};

export const createUnitOfMeasureSchema = z.strictObject(unitOfMeasureFields);
export const updateUnitOfMeasureSchema = z
  .strictObject(unitOfMeasureFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0);
export const unitOfMeasureQuerySchema = z.strictObject({
  q: postgresText.optional(),
  active: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});
export const unitOfMeasureIdSchema = z.uuid();

export type CreateUnitOfMeasure = z.infer<typeof createUnitOfMeasureSchema>;
export type UpdateUnitOfMeasure = z.infer<typeof updateUnitOfMeasureSchema>;
export type UnitOfMeasureQuery = z.infer<typeof unitOfMeasureQuerySchema>;

export function parseUnitOfMeasureInput<T>(
  schema: z.ZodType<T>,
  input: unknown,
): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new BadRequestException({
      code: 'UOM_INVALID_INPUT',
      message: 'Invalid unit of measure input',
      issues: result.error.issues.map(({ path, message }) => ({
        path,
        message,
      })),
    });
  }
  return result.data;
}
