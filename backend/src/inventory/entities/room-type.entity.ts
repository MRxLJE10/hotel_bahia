import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Room } from './room.entity';

// PostgreSQL devuelve NUMERIC como texto; lo convertimos a número.
const numericTransformer = {
  to: (value?: number) => value,
  from: (value: string) => parseFloat(value),
};

@Entity('room_types')
export class RoomType {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 60, unique: true })
  name!: string;

  @Column({ type: 'int' })
  capacity!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: numericTransformer,
  })
  rate!: number;

  @Column({ type: 'text', array: true, default: () => "'{}'" })
  amenities!: string[];

  @Column({
    name: 'image_urls',
    type: 'text',
    array: true,
    default: () => "'{}'",
  })
  imageUrls!: string[];

  @OneToMany(() => Room, (room) => room.roomType)
  rooms!: Room[];
}