import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('units_of_measure')
export class UnitOfMeasure {
  @PrimaryColumn('uuid')
  id!: string;

  @Column('text')
  code!: string;

  @Column('text')
  name!: string;

  @Column('boolean', { name: 'is_builtin', default: false })
  isBuiltIn!: boolean;

  @Column('boolean', { name: 'is_active', default: true })
  isActive!: boolean;

  @Column('timestamptz', { name: 'used_at', nullable: true })
  usedAt!: Date | null;
}
