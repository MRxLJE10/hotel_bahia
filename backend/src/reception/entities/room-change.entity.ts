import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Room } from '../../inventory/entities/room.entity';
import { Reservation } from '../../reservations/entities/reservation.entity';

// Historial de cambios de habitación de una reserva (RF-06).
@Entity('room_changes')
export class RoomChange {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'reservation_id', type: 'uuid' })
  reservationId!: string;

  @ManyToOne(() => Reservation, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'reservation_id' })
  reservation!: Reservation;

  @Column({ name: 'from_room_id', type: 'uuid' })
  fromRoomId!: string;

  @ManyToOne(() => Room, { nullable: false })
  @JoinColumn({ name: 'from_room_id' })
  fromRoom!: Room;

  @Column({ name: 'to_room_id', type: 'uuid' })
  toRoomId!: string;

  @ManyToOne(() => Room, { nullable: false })
  @JoinColumn({ name: 'to_room_id' })
  toRoom!: Room;

  @Column({ type: 'varchar', length: 200, nullable: true })
  reason!: string | null;

  @CreateDateColumn({ name: 'changed_at', type: 'timestamptz' })
  changedAt!: Date;
}
