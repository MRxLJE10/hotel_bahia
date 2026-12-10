import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { numericTransformer } from '../../database/numeric-transformer';
import { SupplyCategory } from '../supply-category';

// Ítem de dotación: toallas, kit de aseo o un producto del minibar.
@Entity('supply_items')
export class SupplyItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 60, unique: true })
  name!: string;

  @Column({ type: 'varchar', length: 20 })
  category!: SupplyCategory;

  // Precio que se carga a la cuenta al consumirlo (0 para lencería y aseo).
  @Column({
    name: 'unit_price',
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  unitPrice!: number;

  // Con esta cantidad o menos en una habitación, se genera una alerta.
  @Column({ name: 'min_stock', type: 'int', default: 1 })
  minStock!: number;
}
