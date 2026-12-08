import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  FindOptionsWhere,
  In,
  LessThan,
  MoreThanOrEqual,
  Repository,
} from 'typeorm';
import { AuthUser } from '../auth/jwt-payload';
import { isStaff } from '../auth/role.enum';
import { isBookable } from '../inventory/entities/room-status.enum';
import { Room } from '../inventory/entities/room.entity';
import {
  PG_EXCLUSION_VIOLATION,
  PG_FOREIGN_KEY_VIOLATION,
  PG_UNIQUE_VIOLATION,
  pgErrorCode,
} from '../inventory/pg-error';
import { Season } from '../seasons/season.entity';
import { cancellationFee } from './cancellation';
import { CLOCK } from './clock';
import type { Clock } from './clock';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { FindReservationsQueryDto } from './dto/find-reservations-query.dto';
import { Reservation } from './entities/reservation.entity';
import { quoteStay } from './pricing';
import { overlapsStay } from './overlap';
import { generateReservationCode } from './reservation-code';
import {
  ACTIVE_STATUSES,
  assertTransition,
  ReservationStatus,
} from './reservation-status';
import { toReservationView, ReservationView } from './reservation-view';
import { hotelToday, stayError } from './stay';

const CODE_ATTEMPTS = 5;
const RELATIONS = { room: { roomType: true }, guest: true } as const;

@Injectable()
export class ReservationsService {
  constructor(
    @InjectRepository(Reservation)
    private readonly reservations: Repository<Reservation>,
    @InjectRepository(Room)
    private readonly rooms: Repository<Room>,
    @InjectRepository(Season)
    private readonly seasons: Repository<Season>,
    @Inject(CLOCK)
    private readonly clock: Clock,
  ) {}

  async create(
    dto: CreateReservationDto,
    user: AuthUser,
  ): Promise<ReservationView> {
    // El huésped reserva a su nombre; el personal debe indicar para quién.
    const guestId = isStaff(user.role) ? dto.guestId : user.id;
    if (!guestId) {
      throw new BadRequestException('Indica guestId: el huésped de la reserva');
    }
    this.assertValidDates(dto.checkIn, dto.checkOut);
    const saved = await this.bookWithUniqueCode(dto, guestId);
    return this.findOne(saved.id, user);
  }

  async findAll(
    query: FindReservationsQueryDto,
    user: AuthUser,
  ): Promise<ReservationView[]> {
    const where: FindOptionsWhere<Reservation> = {};
    if (query.status) {
      where.status = query.status;
    }
    if (!isStaff(user.role)) {
      where.guestId = user.id;
    }
    const list = await this.reservations.find({
      where,
      relations: RELATIONS,
      order: { checkIn: 'ASC', createdAt: 'ASC' },
    });
    return list.map(toReservationView);
  }

  async findOne(id: string, user: AuthUser): Promise<ReservationView> {
    return toReservationView(await this.findVisible({ id }, user));
  }

  async findByCode(code: string, user: AuthUser): Promise<ReservationView> {
    return toReservationView(
      await this.findVisible({ code: code.toUpperCase() }, user),
    );
  }

  async confirm(id: string, user: AuthUser): Promise<ReservationView> {
    const reservation = await this.findVisible({ id }, user);
    assertTransition(reservation.status, ReservationStatus.Confirmada);
    reservation.status = ReservationStatus.Confirmada;
    await this.reservations.save(reservation);
    return toReservationView(reservation);
  }

  async cancel(id: string, user: AuthUser): Promise<ReservationView> {
    const reservation = await this.findVisible({ id }, user);
    assertTransition(reservation.status, ReservationStatus.Cancelada);
    const now = this.clock();
    reservation.status = ReservationStatus.Cancelada;
    reservation.cancelledAt = now;
    reservation.cancellationFee = cancellationFee(
      now,
      reservation.checkIn,
      reservation.total,
      reservation.nights,
    );
    await this.reservations.save(reservation);
    return toReservationView(reservation);
  }

  private assertValidDates(checkIn: string, checkOut: string): void {
    const error = stayError(checkIn, checkOut, hotelToday(this.clock()));
    if (error) {
      throw new BadRequestException(error);
    }
  }

  // RF-09: la reserva se crea en una transacción que bloquea la fila de la
  // habitación (SELECT ... FOR UPDATE). Si llega otra reserva de la misma
  // habitación, espera aquí hasta que esta termine y, al seguir, ya ve la
  // reserva guardada y responde 409. Así solo una de las dos se crea.
  private book(
    dto: CreateReservationDto,
    guestId: string,
    code: string,
  ): Promise<Reservation> {
    return this.reservations.manager.transaction(async (manager) => {
      const rooms = manager.withRepository(this.rooms);
      const reservations = manager.withRepository(this.reservations);
      // Todas las consultas van por la conexión de la transacción. Si alguna
      // pidiera otra conexión del pool mientras se tiene el bloqueo, con muchas
      // reservas simultáneas el pool se agota y todas quedan esperando.
      const seasons = manager.withRepository(this.seasons);

      const room = await rooms.findOne({
        where: { id: dto.roomId },
        relations: { roomType: true },
        lock: { mode: 'pessimistic_write', tables: ['rooms'] },
      });
      if (!room) {
        throw new NotFoundException(`Habitación ${dto.roomId} no encontrada`);
      }
      if (!isBookable(room.status)) {
        throw new ConflictException(
          `La habitación ${room.number} está en mantenimiento`,
        );
      }
      if (dto.guests > room.roomType.capacity) {
        throw new BadRequestException(
          `La habitación ${room.number} admite máximo ${room.roomType.capacity} huéspedes`,
        );
      }
      const overlapping = await reservations.count({
        where: {
          roomId: room.id,
          status: In([...ACTIVE_STATUSES]),
          ...overlapsStay(dto.checkIn, dto.checkOut),
        },
      });
      if (overlapping > 0) {
        throw new ConflictException(
          `La habitación ${room.number} ya está reservada en esas fechas`,
        );
      }

      const inSeason = await seasons.find({
        where: {
          startDate: LessThan(dto.checkOut),
          endDate: MoreThanOrEqual(dto.checkIn),
        },
      });
      const quote = quoteStay(
        room.roomType.rate,
        dto.checkIn,
        dto.checkOut,
        inSeason,
      );
      return reservations.save(
        reservations.create({
          code,
          roomId: room.id,
          guestId,
          checkIn: dto.checkIn,
          checkOut: dto.checkOut,
          guests: dto.guests,
          nights: quote.nights,
          total: quote.total,
          status: ReservationStatus.Pendiente,
        }),
      );
    });
  }

  // El código es aleatorio; si choca con uno existente (muy raro) se repite
  // la transacción completa con otro código.
  private async bookWithUniqueCode(
    dto: CreateReservationDto,
    guestId: string,
  ): Promise<Reservation> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.book(dto, guestId, generateReservationCode());
      } catch (error) {
        const code = pgErrorCode(error);
        if (code === PG_EXCLUSION_VIOLATION) {
          // Segunda barrera (restricción en la base): otra reserva se cruzó.
          throw new ConflictException(
            'La habitación ya está reservada en esas fechas',
          );
        }
        if (code === PG_FOREIGN_KEY_VIOLATION) {
          throw new BadRequestException('El huésped indicado no existe');
        }
        if (code !== PG_UNIQUE_VIOLATION || attempt >= CODE_ATTEMPTS) {
          throw error;
        }
      }
    }
  }

  // Un huésped solo ve sus reservas; para las ajenas responde 404 (no revela que existen).
  private async findVisible(
    where: FindOptionsWhere<Reservation>,
    user: AuthUser,
  ): Promise<Reservation> {
    const reservation = await this.reservations.findOne({
      where,
      relations: RELATIONS,
    });
    if (
      !reservation ||
      (!isStaff(user.role) && reservation.guestId !== user.id)
    ) {
      throw new NotFoundException('Reserva no encontrada');
    }
    return reservation;
  }
}
