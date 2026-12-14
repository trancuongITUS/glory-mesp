import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCurrencies1797206400000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE currencies (
        id uuid PRIMARY KEY,
        code text NOT NULL CONSTRAINT currencies_code_unique UNIQUE
          CONSTRAINT currencies_code_format CHECK (code COLLATE "C" ~ '^[A-Z]{3}$'),
        name text NOT NULL CONSTRAINT currencies_name_not_blank CHECK (name ~ '[^[:space:]]'),
        decimal_places smallint NOT NULL
          CONSTRAINT currencies_decimal_places_range CHECK (decimal_places BETWEEN 0 AND 6),
        is_active boolean NOT NULL DEFAULT true,
        used_at timestamptz
      )
    `);
    await queryRunner.query(`
      INSERT INTO currencies (id, code, name, decimal_places) VALUES
        ('ff450ed6-d1f9-4c4c-bd42-55570c5be082', 'VND', 'Đồng Việt Nam', 0),
        ('613cb4c2-6a36-4cb2-aa9f-51bd12e938cf', 'USD', 'Đô la Mỹ', 2),
        ('30b28bf6-0a1c-4c7f-bc53-a393cdeb625d', 'JPY', 'Yên Nhật', 0)
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE currencies');
  }
}
