import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ReceptionService } from '../reception/reception.service';
import { CLOCK } from '../reservations/clock';
import type { Clock } from '../reservations/clock';
import { Reservation } from '../reservations/entities/reservation.entity';
import { toReservationView } from '../reservations/reservation-view';
import { SuppliesService } from '../supplies/supplies.service';
import { Account, buildAccount } from './account';
import { renderAccountPdf } from './account-pdf';

@Injectable()
export class AccountService {
  constructor(
    @InjectRepository(Reservation)
    private readonly reservations: Repository<Reservation>,
    private readonly supplies: SuppliesService,
    private readonly reception: ReceptionService,
    @Inject(CLOCK)
    private readonly clock: Clock,
  ) {}

  // Reúne hospedaje, consumos del minibar y cambios de habitación.
  async account(id: string): Promise<Account> {
    const reservation = await this.reservations.findOne({
      where: { id },
      relations: { room: { roomType: true }, guest: true },
    });
    if (!reservation) {
      throw new NotFoundException('Reserva no encontrada');
    }
    const [summary, changes] = await Promise.all([
      this.supplies.consumptionsOf(id),
      this.reception.roomChanges(id),
    ]);
    return buildAccount(
      toReservationView(reservation),
      summary,
      changes,
      this.clock(),
    );
  }

  async pdf(id: string): Promise<{ code: string; file: Buffer }> {
    const account = await this.account(id);
    return {
      code: account.reservation.code,
      file: await renderAccountPdf(account),
    };
  }
}
