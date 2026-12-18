import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { postgresText } from '../customer.schemas.js';

const optionalText = postgresText
  .nullable()
  .transform((value) => value || null)
  .optional();
const booleanQuery = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional();
const fields = {
  address: postgresText.refine((value) => value.length > 0),
  recipientName: optionalText,
  contactInfo: optionalText,
  isActive: z.boolean().optional(),
};

export const deliveryAddressIdSchema = z.uuid();
export const createDeliveryAddressSchema = z.strictObject(fields);
export const updateDeliveryAddressSchema = createDeliveryAddressSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0);
export const deliveryAddressQuerySchema = z
  .strictObject({
    q: postgresText.optional(),
    active: booleanQuery,
    selectable: booleanQuery,
  })
  .refine(({ active, selectable }) => !(selectable && active === false), {
    path: ['active'],
    message: 'Selectable addresses must be active',
  });

export type CreateDeliveryAddress = z.infer<typeof createDeliveryAddressSchema>;
export type UpdateDeliveryAddress = z.infer<typeof updateDeliveryAddressSchema>;
export type DeliveryAddressQuery = z.infer<typeof deliveryAddressQuerySchema>;

export function parseDeliveryAddressInput<T>(
  schema: z.ZodType<T>,
  input: unknown,
): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new BadRequestException({
      code: 'DELIVERY_ADDRESS_INVALID_INPUT',
      message: 'Invalid delivery address input',
      issues: result.error.issues.map(({ path, message }) => ({
        path,
        message,
      })),
    });
  }
  return result.data;
}
