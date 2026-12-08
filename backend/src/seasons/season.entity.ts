import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { numericTransformer } from '../database/numeric-transformer';

// Temporada alta: las noches entre startDate y endDate (ambas incluidas)
// llevan un recargo. El CRUD de temporadas lo implementa P5.
@Entity('seasons')
export class Season {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 60 })
  name!: string;

  // Fechas como texto 'YYYY-MM-DD' para no sufrir con zonas horarias.
  @Column({ name: 'start_date', type: 'date' })
  startDate!: string;

  @Column({ name: 'end_date', type: 'date' })
  endDate!: string;

  @Column({
    name: 'surcharge_percent',
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numericTransformer,
  })
  surchargePercent!: number;
}
