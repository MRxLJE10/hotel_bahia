import { Room } from '../inventory/entities/room.entity';
import { RoomChange } from './entities/room-change.entity';

// Habitación a la que se puede pasar la reserva.
export interface RoomOptionView {
  id: string;
  number: string;
  type: string;
  capacity: number;
  rate: number;
}

export interface RoomChangeView {
  id: string;
  from: { id: string; number: string };
  to: { id: string; number: string };
  reason: string | null;
  changedAt: Date;
}

export function toRoomOption(room: Room): RoomOptionView {
  return {
    id: room.id,
    number: room.number,
    type: room.roomType.name,
    capacity: room.roomType.capacity,
    rate: room.roomType.rate,
  };
}

export function toRoomChangeView(change: RoomChange): RoomChangeView {
  return {
    id: change.id,
    from: { id: change.fromRoomId, number: change.fromRoom?.number ?? '' },
    to: { id: change.toRoomId, number: change.toRoom?.number ?? '' },
    reason: change.reason,
    changedAt: change.changedAt,
  };
}
