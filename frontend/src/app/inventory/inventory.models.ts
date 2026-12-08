export const ROOM_STATUSES = ['Disponible', 'Ocupada', 'En limpieza', 'En mantenimiento'] as const;

export type RoomStatus = (typeof ROOM_STATUSES)[number];

export interface RoomType {
  id: string;
  name: string;
  capacity: number;
  rate: number;
  amenities: string[];
  imageUrls: string[];
}

export type RoomTypeData = Omit<RoomType, 'id'>;

export interface Room {
  id: string;
  number: string;
  roomTypeId: string;
  roomType?: RoomType;
  status: RoomStatus;
}

export interface RoomData {
  number: string;
  roomTypeId: string;
  status: RoomStatus;
}

export interface RoomFilters {
  status?: RoomStatus;
  roomTypeId?: string;
}

// Convierte "Wi-Fi, TV,  , Minibar" en ["Wi-Fi", "TV", "Minibar"].
export function splitList(text: string, separator: RegExp = /,/): string[] {
  return text
    .split(separator)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}
