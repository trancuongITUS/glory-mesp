import { describe, expect, it } from 'vitest';
import {
  createCustomerSchema,
  customerIdSchema,
  customerQuerySchema,
  updateCustomerSchema,
} from './customer.schemas.js';

describe('customer input', () => {
  it('normalizes the hand-entered code and keeps Vietnamese casing in names', () => {
    expect(
      createCustomerSchema.parse({ code: ' mã-01 ', name: ' Đại lý Hà Nội ' }),
    ).toEqual({
      code: 'MÃ-01',
      name: 'Đại lý Hà Nội',
    });
  });

  it('checks the UTF-8 byte limit after normalizing the code', () => {
    expect(
      createCustomerSchema.parse({ code: 'é'.repeat(1024), name: 'Tên' }).code,
    ).toBe('É'.repeat(1024));
    expect(
      createCustomerSchema.safeParse({ code: 'é'.repeat(1025), name: 'Tên' })
        .success,
    ).toBe(false);
    // U+0390 uppercases to three two-byte code points.
    expect(
      updateCustomerSchema.safeParse({ code: 'ΐ'.repeat(342) }).success,
    ).toBe(false);
  });

  it.each([
    { code: '  ' },
    { name: '\t' },
    { code: 'KH\0' },
    { name: 'Tên\0' },
    { name: 'Tên\uD800' },
    { name: null },
    { isActive: null },
    { id: 'unexpected' },
    { usedAt: null },
    { codeLocked: false },
    {},
  ])('rejects invalid patch %j', (input) => {
    expect(updateCustomerSchema.safeParse(input).success).toBe(false);
  });

  it('preserves valid supplementary Unicode characters', () => {
    expect(updateCustomerSchema.parse({ name: 'Đại lý 🏪' })).toEqual({ name: 'Đại lý 🏪' });
  });

  it('validates UUIDs, query text and the optional boolean filter', () => {
    expect(customerIdSchema.safeParse('invalid').success).toBe(false);
    expect(
      customerQuerySchema.parse({ q: ' đại lý ', active: 'false' }),
    ).toEqual({
      q: 'đại lý',
      active: false,
    });
    expect(customerQuerySchema.parse({})).toEqual({});
    for (const query of [
      { q: '\0' },
      { active: '0' },
      { active: ['true', 'false'] },
      { sort: 'code' },
    ]) {
      expect(customerQuerySchema.safeParse(query).success).toBe(false);
    }
  });
});
