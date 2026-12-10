import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Not, Repository } from 'typeorm';
import { isBookable, RoomStatus } from '../inventory/entities/room-status.enum';
import { Room } from '../inventory/entities/room.entity';
import { PG_EXCLUSION_VIOLATION, pgErrorCode } from '../inventory/pg-error';
import { CLOCK } from '../reservations/clock';
import type { Clock } from '../reservations/clock';
import { Reservation } from '../reservations/entities/reservation.entity';
import { overlapsStay } from '../reservations/overlap';
import {
  ACTIVE_STATUSES,
  assertTransition,
  ReservationStatus,
} from '../reservations/reservation-status';
import {
  ReservationView,
  toReservationView,
} from '../reservations/reservation-view';
import { hotelToday } from '../reservations/stay';
import { ChangeRoomDto } from './dto/change-room.dto';
import { RoomChange } from './entities/room-change.entity';
import { canChangeRoom, checkInError } from './reception-rules';
import {
  RoomChangeView,
  RoomOptionView,
  toRoomChangeView,
  toRoomOption,
} from './reception-views';

const RELATIONS = { room: { roomType: true }, guest: true } as const;

// RF-06: operación de recepción. Cada acción cambia la reserva y el estado
// operativo de la habitación en la misma transacción.
@Injectable()
export class ReceptionService {
  constructor(
    @InjectRepository(Reservation)
    private readonly reservations: Repository<Reservation>,
    @InjectRepository(Room)
    private readonly rooms: Repository<Room>,
    @InjectRepository(RoomChange)
    private readonly changes: Repository<RoomChange>,
    @Inject(CLOCK)
    private readonly clock: Clock,
  ) {}

  // Confirmada → En curso. La habitación queda Ocupada.
  async checkIn(id: string): Promise<ReservationView> {
    await this.reservations.manager.transaction(async (manager) => {
      const reservation = await this.lockReservation(manager, id);
      assertTransition(reservation.status, ReservationStatus.EnCurso);
      const error = checkInError(
        hotelToday(this.clock()),
        reservation.checkIn,
        reservation.checkOut,
      );
      if (error) {
        throw new ConflictException(error);
      }
      const [room] = await this.lockRooms(manager, [reservation.roomId]);
      if (!isBookable(room.status)) {
        throw new ConflictException(
          `La habitación ${room.number} está en mantenimiento; cambia de habitación antes del check-in`,
        );
      }
      reservation.status = ReservationStatus.EnCurso;
      reservation.checkedInAt = this.clock();
      room.status = RoomStatus.Ocupada;
      await manager.save([reservation, room]);
    });
    return this.view(id);
  }

  // En curso → Finalizada. La habitación pasa a En limpieza.
  async checkOut(id: string): Promise<ReservationView> {
    await this.reservations.manager.transaction(async (manager) => {
      const reservation = await this.lockReservation(manager, id);
      assertTransition(reservation.status, ReservationStatus.Finalizada);
      const [room] = await this.lockRooms(manager, [reservation.roomId]);
      reservation.status = ReservationStatus.Finalizada;
      reservation.checkedOutAt = this.clock();
      room.status = RoomStatus.EnLimpieza;
      await manager.save([reservation, room]);
    });
    return this.view(id);
  }

  // Habitaciones a las que se puede pasar la reserva: no en mantenimiento,
  // con capacidad suficiente y sin otra reserva activa en esas fechas.
  async roomOptions(id: string): Promise<RoomOptionView[]> {
    const reservation = await this.findReservation(id);
    this.assertCanChange(reservation);
    const [rooms, busy] = await Promise.all([
      this.rooms.find({
        relations: { roomType: true },
        order: { number: 'ASC' },
      }),
      this.reservations.find({
        select: { roomId: true },
        where: {
          id: Not(reservation.id),
          status: In([...ACTIVE_STATUSES]),
          ...overlapsStay(reservation.checkIn, reservation.checkOut),
        },
      }),
    ]);
    const taken = new Set(busy.map((r) => r.roomId));
    return rooms
      .filter(
        (room) =>
          room.id !== reservation.roomId &&
          isBookable(room.status) &&
          room.roomType.capacity >= reservation.guests &&
          !taken.has(room.id),
      )
      .map(toRoomOption);
  }

  // Pasa la reserva a otra habitación. Si el huésped ya está alojado, la
  // habitación anterior queda En limpieza y la nueva, Ocupada. El total de la
  // reserva no cambia: el cambio lo decide el hotel.
  async changeRoom(id: string, dto: ChangeRoomDto): Promise<ReservationView> {
    try {
      await this.reservations.manager.transaction(async (manager) => {
        const reservation = await this.lockReservation(manager, id);
        this.assertCanChange(reservation);
        if (dto.roomId === reservation.roomId) {
          throw new BadRequestException('La reserva ya está en esa habitación');
        }
        const rooms = await this.lockRooms(manager, [
          reservation.roomId,
          dto.roomId,
        ]);
        const from = rooms.find((r) => r.id === reservation.roomId) as Room;
        const to = rooms.find((r) => r.id === dto.roomId);
        if (!to) {
          throw new NotFoundException(`Habitación ${dto.roomId} no encontrada`);
        }
        if (!isBookable(to.status)) {
          throw new ConflictException(
            `La habitación ${to.number} está en mantenimiento`,
          );
        }
        if (to.roomType.capacity < reservation.guests) {
          throw new BadRequestException(
            `La habitación ${to.number} admite máximo ${to.roomType.capacity} huéspedes`,
          );
        }
        const overlapping = await manager
          .withRepository(this.reservations)
          .count({
            where: {
              id: Not(reservation.id),
              roomId: to.id,
              status: In([...ACTIVE_STATUSES]),
              ...overlapsStay(reservation.checkIn, reservation.checkOut),
            },
          });
        if (overlapping > 0) {
          throw new ConflictException(
            `La habitación ${to.number} ya está reservada en esas fechas`,
          );
        }

        reservation.roomId = to.id;
        const toSave: (Reservation | Room)[] = [reservation];
        if (reservation.status === ReservationStatus.EnCurso) {
          from.status = RoomStatus.EnLimpieza;
          to.status = RoomStatus.Ocupada;
          toSave.push(from, to);
        }
        await manager.save(toSave);
        const changes = manager.withRepository(this.changes);
        await changes.save(
          changes.create({
            reservationId: reservation.id,
            fromRoomId: from.id,
            toRoomId: to.id,
            reason: dto.reason?.trim() || null,
          }),
        );
      });
    } catch (error) {
      // Segunda barrera: la restricción de la base impide reservas cruzadas.
      if (pgErrorCode(error) === PG_EXCLUSION_VIOLATION) {
        throw new ConflictException(
          'La habitación ya está reservada en esas fechas',
        );
      }
      throw error;
    }
    return this.view(id);
  }

  async roomChanges(id: string): Promise<RoomChangeView[]> {
    await this.findReservation(id);
    const list = await this.changes.find({
      where: { reservationId: id },
      relations: { fromRoom: true, toRoom: true },
      order: { changedAt: 'ASC' },
    });
    return list.map(toRoomChangeView);
  }

  // ----- Comunes -----

  private assertCanChange(reservation: Reservation): void {
    if (!canChangeRoom(reservation.status)) {
      throw new ConflictException(
        `Una reserva ${reservation.status} no se puede cambiar de habitación`,
      );
    }
  }

  // Bloquea la reserva para que dos recepcionistas no la operen a la vez.
  private async lockReservation(
    manager: EntityManager,
    id: string,
  ): Promise<Reservation> {
    const reservation = await manager
      .withRepository(this.reservations)
      .findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
    if (!reservation) {
      throw new NotFoundException('Reserva no encontrada');
    }
    return reservation;
  }

  // Bloquea las habitaciones siempre en el mismo orden (por id) para evitar
  // bloqueos cruzados entre dos cambios simultáneos.
  private lockRooms(manager: EntityManager, ids: string[]): Promise<Room[]> {
    return manager.withRepository(this.rooms).find({
      where: { id: In(ids) },
      relations: { roomType: true },
      order: { id: 'ASC' },
      lock: { mode: 'pessimistic_write', tables: ['rooms'] },
    });
  }

  private async findReservation(id: string): Promise<Reservation> {
    const reservation = await this.reservations.findOne({ where: { id } });
    if (!reservation) {
      throw new NotFoundException('Reserva no encontrada');
    }
    return reservation;
  }

  private async view(id: string): Promise<ReservationView> {
    const reservation = await this.reservations.findOneOrFail({
      where: { id },
      relations: RELATIONS,
    });
    return toReservationView(reservation);
  }
}
