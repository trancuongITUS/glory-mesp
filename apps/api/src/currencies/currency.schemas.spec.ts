import { describe, expect, it } from 'vitest';
import {
  createCurrencySchema,
  currencyQuerySchema,
  updateCurrencySchema,
} from './currency.schemas.js';

describe('currency input', () => {
  it('normalizes the code and name without overriding decimal places', () => {
    expect(
      createCurrencySchema.parse({
        code: ' usd ',
        name: ' Đô la Mỹ ',
        decimalPlaces: 6,
      }),
    ).toEqual({ code: 'USD', name: 'Đô la Mỹ', decimalPlaces: 6 });
  });

  it.each([-1, 1.5, 7, '2', null])(
    'rejects decimal places %s',
    (decimalPlaces) => {
      expect(updateCurrencySchema.safeParse({ decimalPlaces }).success).toBe(
        false,
      );
    },
  );

  it('keeps false distinct from a missing active filter', () => {
    expect(currencyQuerySchema.parse({ active: 'false' })).toEqual({
      active: false,
    });
    expect(currencyQuerySchema.parse({})).toEqual({});
  });
});
