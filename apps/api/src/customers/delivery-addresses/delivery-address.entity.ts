import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('delivery_addresses')
export class DeliveryAddress {
  @PrimaryColumn('uuid')
  id!: string;

  @Column('uuid', { name: 'customer_id' })
  customerId!: string;

  @Column('text')
  address!: string;

  @Column('text', { name: 'recipient_name', nullable: true })
  recipientName!: string | null;

  @Column('text', { name: 'contact_info', nullable: true })
  contactInfo!: string | null;

  @Column('boolean', { name: 'is_active', default: true })
  isActive!: boolean;
}
