import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { And, In, LessThan, MoreThanOrEqual, Repository } from 'typeorm';
import { monthBounds } from '../availability/calendar';
import { Room } from '../inventory/entities/room.entity';
import { CLOCK } from '../reservations/clock';
import type { Clock } from '../reservations/clock';
import { Reservation } from '../reservations/entities/reservation.entity';
import { overlapsStay } from '../reservations/overlap';
import { ReservationStatus } from '../reservations/reservation-status';
import { hotelToday } from '../reservations/stay';
import {
  countByStatus,
  dailyOccupancy,
  DailyOccupancy,
  monthlyRevenue,
  MonthlyRevenue,
  OCCUPYING_STATUSES,
  REVENUE_STATUSES,
  StatusCount,
} from './dashboard-metrics';

// RF-07: consultas del panel. Los cálculos viven en dashboard-metrics.ts.
@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Room)
    private readonly rooms: Repository<Room>,
    @InjectRepository(Reservation)
    private readonly reservations: Repository<Reservation>,
    @Inject(CLOCK)
    private readonly clock: Clock,
  ) {}

  async occupancy(month?: string): Promise<{
    month: string;
    days: DailyOccupancy[];
  }> {
    const target = month ?? hotelToday(this.clock()).slice(0, 7);
    const { start, end } = monthBounds(target);
    const [rooms, reservations] = await Promise.all([
      this.rooms.find({ select: { status: true } }),
      this.reservations.find({
        select: { checkIn: true, checkOut: true, status: true },
        where: {
          status: In([...OCCUPYING_STATUSES]),
          ...overlapsStay(start, end),
        },
      }),
    ]);
    return {
      month: target,
      days: dailyOccupancy(target, rooms, reservations),
    };
  }

  async revenue(year?: number): Promise<{
    year: number;
    months: MonthlyRevenue[];
  }> {
    const target = year ?? Number(hotelToday(this.clock()).slice(0, 4));
    const reservations = await this.reservations.find({
      select: {
        checkIn: true,
        status: true,
        total: true,
        cancellationFee: true,
      },
      where: {
        status: In([...REVENUE_STATUSES]),
        checkIn: And(
          MoreThanOrEqual(`${target}-01-01`),
          LessThan(`${target + 1}-01-01`),
        ),
      },
    });
    return { year: target, months: monthlyRevenue(target, reservations) };
  }

  async byStatus(): Promise<StatusCount[]> {
    const rows = await this.reservations
      .createQueryBuilder('reservation')
      .select('reservation.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('reservation.status')
      .getRawMany<{ status: ReservationStatus; count: string }>();
    return countByStatus(
      rows.map((row) => ({ status: row.status, count: Number(row.count) })),
    );
  }
}
