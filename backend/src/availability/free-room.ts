import { Room } from '../inventory/entities/room.entity';
import { RoomStatus } from '../inventory/entities/room-status.enum';

export interface FreeRoom {
  id: string;
  number: string;
  status: RoomStatus;
  roomType: { id: string; name: string; capacity: number; rate: number };
}

export interface FreeRoomsView {
  checkIn: string;
  checkOut: string;
  nights: number;
  rooms: FreeRoom[];
}

export function toFreeRoom(room: Room): FreeRoom {
  return {
    id: room.id,
    number: room.number,
    status: room.status,
    roomType: {
      id: room.roomType.id,
      name: room.roomType.name,
      capacity: room.roomType.capacity,
      rate: room.roomType.rate,
    },
  };
}
