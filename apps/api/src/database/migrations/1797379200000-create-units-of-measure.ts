import type { MigrationInterface, QueryRunner } from 'typeorm';

// The whitespace characters removed by JavaScript String.trim().
const whitespace = String.raw`U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'`;

export class CreateUnitsOfMeasure1797379200000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE units_of_measure (
        id uuid PRIMARY KEY,
        code text NOT NULL CONSTRAINT units_of_measure_code_unique UNIQUE
          CONSTRAINT units_of_measure_code_format CHECK (
            code <> '' AND code = btrim(code, ${whitespace})
            AND octet_length(code) <= 2048
            AND code = upper(code COLLATE pg_catalog."und-x-icu")
          ),
        name text NOT NULL CONSTRAINT units_of_measure_name_format CHECK (
          name <> '' AND name = btrim(name, ${whitespace})
        ),
        is_builtin boolean NOT NULL DEFAULT false,
        is_active boolean NOT NULL DEFAULT true,
        used_at timestamptz,
        CONSTRAINT units_of_measure_builtin_active CHECK (NOT is_builtin OR is_active)
      )
    `);
    await queryRunner.query(`
      INSERT INTO units_of_measure (id, code, name, is_builtin) VALUES
        ('f14a801e-232d-4e15-9000-000000000001', 'MG', 'Miligam', true),
        ('f14a801e-232d-4e15-9000-000000000002', 'G', 'Gam', true),
        ('f14a801e-232d-4e15-9000-000000000003', 'KG', 'Kilogram', true),
        ('f14a801e-232d-4e15-9000-000000000004', 'T', 'Tấn', true),
        ('f14a801e-232d-4e15-9000-000000000005', 'MM', 'Milimét', true),
        ('f14a801e-232d-4e15-9000-000000000006', 'CM', 'Centimét', true),
        ('f14a801e-232d-4e15-9000-000000000007', 'M', 'Mét', true),
        ('f14a801e-232d-4e15-9000-000000000008', 'KM', 'Kilômét', true),
        ('f14a801e-232d-4e15-9000-000000000009', 'MM2', 'Milimét vuông', true),
        ('f14a801e-232d-4e15-9000-000000000010', 'CM2', 'Centimét vuông', true),
        ('f14a801e-232d-4e15-9000-000000000011', 'M2', 'Mét vuông', true),
        ('f14a801e-232d-4e15-9000-000000000012', 'ML', 'Mililít', true),
        ('f14a801e-232d-4e15-9000-000000000013', 'L', 'Lít', true),
        ('f14a801e-232d-4e15-9000-000000000014', 'CM3', 'Centimét khối', true),
        ('f14a801e-232d-4e15-9000-000000000015', 'M3', 'Mét khối', true)
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE units_of_measure');
  }
}
