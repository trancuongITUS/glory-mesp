import type { MigrationInterface, QueryRunner } from 'typeorm';

// The whitespace characters removed by JavaScript String.trim().
const whitespace = String.raw`U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'`;

export class CreateCustomers1797292800000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE customers (
        id uuid PRIMARY KEY,
        code text NOT NULL CONSTRAINT customers_code_unique UNIQUE
          CONSTRAINT customers_code_format CHECK (
            code <> '' AND code = btrim(code, ${whitespace})
            AND octet_length(code) <= 2048
            AND code = upper(code COLLATE pg_catalog."und-x-icu")
          ),
        name text NOT NULL CONSTRAINT customers_name_format CHECK (
          name <> '' AND name = btrim(name, ${whitespace})
        ),
        is_active boolean NOT NULL DEFAULT true,
        used_at timestamptz
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE customers');
  }
}
