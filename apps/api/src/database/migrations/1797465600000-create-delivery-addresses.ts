import type { MigrationInterface, QueryRunner } from 'typeorm';

// The whitespace characters removed by JavaScript String.trim().
const whitespace = String.raw`U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'`;

export class CreateDeliveryAddresses1797465600000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE delivery_addresses (
        id uuid PRIMARY KEY,
        customer_id uuid NOT NULL CONSTRAINT delivery_addresses_customer_fk
          REFERENCES customers(id) ON DELETE RESTRICT,
        address text NOT NULL CONSTRAINT delivery_addresses_address_not_blank
          CHECK (btrim(address, ${whitespace}) <> ''),
        recipient_name text,
        contact_info text,
        is_active boolean NOT NULL DEFAULT true
      )
    `);
    await queryRunner.query(`
      CREATE INDEX delivery_addresses_customer_active_idx
        ON delivery_addresses (customer_id, is_active)
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE delivery_addresses');
  }
}
