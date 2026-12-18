import { describe, expect, it } from 'vitest';
import {
  createDeliveryAddressSchema,
  deliveryAddressIdSchema,
  deliveryAddressQuerySchema,
  updateDeliveryAddressSchema,
} from './delivery-address.schemas.js';

describe('delivery address input', () => {
  it('trims text, preserves free-form contact, and normalizes blank optional text to null', () => {
    expect(
      createDeliveryAddressSchema.parse({
        address: '  Đại Lý\nHà Nội  ',
        recipientName: ' \t ',
        contactInfo: '  Gọi lễ tân / máy lẻ 2  ',
      }),
    ).toEqual({
      address: 'Đại Lý\nHà Nội',
      recipientName: null,
      contactInfo: 'Gọi lễ tân / máy lẻ 2',
    });
    expect(updateDeliveryAddressSchema.parse({ contactInfo: null })).toEqual({
      contactInfo: null,
    });
    expect(createDeliveryAddressSchema.parse({ address: 'A' })).toEqual({
      address: 'A',
    });
  });

  it.each([
    {},
    { address: ' \t\n\u00a0' },
    { address: 'a\0' },
    { address: 'a\ud800' },
    { address: null },
    { address: 'A', isActive: 'false' },
    { address: 'A', id: '123' },
    { address: 'A', customerId: '123' },
  ])('rejects invalid create input %j', (input) => {
    expect(createDeliveryAddressSchema.safeParse(input).success).toBe(false);
  });

  it('checks UUIDs, strict patches and selectable status combinations', () => {
    expect(deliveryAddressIdSchema.safeParse('bad-id').success).toBe(false);
    expect(updateDeliveryAddressSchema.safeParse({}).success).toBe(false);
    expect(
      updateDeliveryAddressSchema.safeParse({ unexpected: true }).success,
    ).toBe(false);
    expect(
      deliveryAddressQuerySchema.parse({
        q: ' Hà Nội %_ ',
        active: 'true',
        selectable: 'true',
      }),
    ).toEqual({ q: 'Hà Nội %_', active: true, selectable: true });
    expect(
      deliveryAddressQuerySchema.safeParse({
        active: 'false',
        selectable: 'true',
      }).success,
    ).toBe(false);
    expect(
      deliveryAddressQuerySchema.safeParse({ selectable: '1' }).success,
    ).toBe(false);
    expect(
      deliveryAddressQuerySchema.safeParse({ active: ['true', 'false'] })
        .success,
    ).toBe(false);
  });
});
