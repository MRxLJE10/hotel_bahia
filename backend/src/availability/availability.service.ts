import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { isBookable } from '../inventory/entities/room-status.enum';
import { Room } from '../inventory/entities/room.entity';
import { CLOCK } from '../reservations/clock';
import type { Clock } from '../reservations/clock';
import { Reservation } from '../reservations/entities/reservation.entity';
import { overlapsStay } from '../reservations/overlap';
import { ACTIVE_STATUSES } from '../reservations/reservation-status';
import { hotelToday, nightsBetween, stayError } from '../reservations/stay';
import {
  buildCalendar,
  CALENDAR_STATUSES,
  monthBounds,
  OccupancyCalendar,
} from './calendar';
import { AvailabilityQueryDto } from './dto/availability-query.dto';
import { FreeRoomsView, toFreeRoom } from './free-room';

@Injectable()
export class AvailabilityService {
  constructor(
    @InjectRepository(Room)
    private readonly rooms: Repository<Room>,
    @InjectRepository(Reservation)
    private readonly reservations: Repository<Reservation>,
    @Inject(CLOCK)
    private readonly clock: Clock,
  ) {}

  // RF-02: habitaciones que se pueden reservar en [checkIn, checkOut).
  async freeRooms(query: AvailabilityQueryDto): Promise<FreeRoomsView> {
    const { checkIn, checkOut, guests, type } = query;
    const error = stayError(checkIn, checkOut, hotelToday(this.clock()));
    if (error) {
      throw new BadRequestException(error);
    }
    const [rooms, reserved] = await Promise.all([
      this.allRooms(),
      this.reservedRoomIds(checkIn, checkOut),
    ]);
    const free = rooms.filter(
      (room) =>
        isBookable(room.status) &&
        !reserved.has(room.id) &&
        (guests === undefined || room.roomType.capacity >= guests) &&
        (type === undefined ||
          room.roomType.name.toLowerCase() === type.toLowerCase()),
    );
    return {
      checkIn,
      checkOut,
      nights: nightsBetween(checkIn, checkOut),
      rooms: free.map(toFreeRoom),
    };
  }

  // Habitaciones con una reserva activa que se cruza con las fechas. También lo usa el catálogo.
  async reservedRoomIds(
    checkIn: string,
    checkOut: string,
  ): Promise<Set<string>> {
    const list = await this.reservations.find({
      select: { roomId: true },
      where: {
        status: In([...ACTIVE_STATUSES]),
        ...overlapsStay(checkIn, checkOut),
      },
    });
    return new Set(list.map((reservation) => reservation.roomId));
  }

  // RF-02: ocupación de cada habitación, noche a noche, en un mes.
  async monthlyCalendar(month: string): Promise<OccupancyCalendar> {
    const { start, end } = monthBounds(month);
    const [rooms, reservations] = await Promise.all([
      this.allRooms(),
      this.reservations.find({
        where: {
          status: In([...CALENDAR_STATUSES]),
          ...overlapsStay(start, end),
        },
        relations: { guest: true },
      }),
    ]);
    return buildCalendar(month, rooms, reservations);
  }

  private allRooms(): Promise<Room[]> {
    return this.rooms.find({
      relations: { roomType: true },
      order: { number: 'ASC' },
    });
  }
}
