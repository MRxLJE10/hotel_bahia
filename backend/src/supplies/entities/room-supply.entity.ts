import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Room } from '../../inventory/entities/room.entity';
import { SupplyItem } from './supply-item.entity';

// Existencias de un ítem en una habitación.
@Entity('room_supplies')
export class RoomSupply {
  @PrimaryColumn({ name: 'room_id', type: 'uuid' })
  roomId!: string;

  @PrimaryColumn({ name: 'item_id', type: 'uuid' })
  itemId!: string;

  @ManyToOne(() => Room, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'room_id' })
  room!: Room;

  @ManyToOne(() => SupplyItem, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'item_id' })
  item!: SupplyItem;

  @Column({ type: 'int', default: 0 })
  quantity!: number;
}
