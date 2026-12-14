import { describe, expect, it } from 'vitest';
import {
  createUnitOfMeasureSchema,
  parseUnitOfMeasureInput,
  unitOfMeasureIdSchema,
  unitOfMeasureQuerySchema,
  updateUnitOfMeasureSchema,
} from './unit-of-measure.schemas.js';

describe('unit of measure input', () => {
  it('normalizes codes of varying lengths and preserves name case', () => {
    expect(
      createUnitOfMeasureSchema.parse({ code: '  m2  ', name: ' Mét vuông ' }),
    ).toEqual({ code: 'M2', name: 'Mét vuông' });
    expect(
      createUnitOfMeasureSchema.parse({
        code: ' hop12 ',
        name: ' Hộp ',
        isActive: false,
      }),
    ).toEqual({ code: 'HOP12', name: 'Hộp', isActive: false });
  });

  it.each([
    { code: '\t' },
    { name: ' ' },
    { code: '\uD800' },
    { name: 'Hộp\0' },
    { code: 'é'.repeat(1025) },
    { isActive: 'true' },
    { id: 'id' },
    { isBuiltIn: true },
    { usedAt: null },
    { codeLocked: true },
  ])('rejects invalid and read-only fields %#', (patch) => {
    expect(
      createUnitOfMeasureSchema.safeParse({
        code: 'HOP',
        name: 'Hộp',
        ...patch,
      }).success,
    ).toBe(false);
  });

  it('requires a nonempty patch and parses only known query parameters', () => {
    expect(updateUnitOfMeasureSchema.safeParse({}).success).toBe(false);
    expect(updateUnitOfMeasureSchema.parse({ isActive: false })).toEqual({
      isActive: false,
    });
    expect(
      unitOfMeasureQuerySchema.parse({ q: ' Mét ', active: 'false' }),
    ).toEqual({ q: 'Mét', active: false });
    expect(
      unitOfMeasureQuerySchema.safeParse({ active: ['true', 'false'] }).success,
    ).toBe(false);
    expect(unitOfMeasureQuerySchema.safeParse({ offset: '1' }).success).toBe(
      false,
    );
    expect(() =>
      parseUnitOfMeasureInput(unitOfMeasureIdSchema, 'invalid'),
    ).toThrow(
      expect.objectContaining({
        status: 400,
        response: expect.objectContaining({ code: 'UOM_INVALID_INPUT' }),
      }),
    );
  });
});
