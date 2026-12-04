import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { RoomStatus } from './room-status.enum';
import { RoomType } from './room-type.entity';

@Entity('rooms')
export class Room {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 10, unique: true })
  number!: string;

  @Column({ name: 'room_type_id', type: 'uuid' })
  roomTypeId!: string;

  @ManyToOne(() => RoomType, (roomType) => roomType.rooms, { nullable: false })
  @JoinColumn({ name: 'room_type_id' })
  roomType!: RoomType;

  @Column({ type: 'varchar', length: 20, default: RoomStatus.Disponible })
  status!: RoomStatus;
}