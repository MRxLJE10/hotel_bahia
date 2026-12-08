import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import {
  RESERVATION_STATUSES,
  Reservation,
  ReservationStatus,
  canCancel,
} from '../reservations/reservation.models';
import { ReservationsService } from '../reservations/reservations.service';
import { messageFrom } from '../shared/http-error';

// Huésped: ve y cancela sus reservas. Personal: ve todas, filtra, confirma y cancela.
@Component({
  selector: 'app-my-reservations',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './my-reservations.html',
  styleUrl: './my-reservations.css',
})
export class MyReservations implements OnInit {
  private readonly service = inject(ReservationsService);
  protected readonly auth = inject(AuthService);

  protected readonly statuses = RESERVATION_STATUSES;
  protected readonly canCancel = canCancel;
  protected readonly reservations = signal<Reservation[]>([]);
  protected readonly filter = signal<ReservationStatus | ''>('');
  protected readonly loading = signal(true);
  protected readonly busyId = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  protected setFilter(value: string): void {
    this.filter.set(value as ReservationStatus | '');
    this.load();
  }

  protected confirm(reservation: Reservation): void {
    this.act(
      reservation,
      this.service.confirm(reservation.id),
      () => `Reserva ${reservation.code} confirmada.`,
    );
  }

  protected cancel(reservation: Reservation): void {
    const sure = window.confirm(
      `¿Cancelar la reserva ${reservation.code}? Si faltan menos de 48 horas para la llegada se cobra una noche.`,
    );
    if (!sure) {
      return;
    }
    this.act(reservation, this.service.cancel(reservation.id), (updated) =>
      updated.cancellationFee > 0
        ? `Reserva ${updated.code} cancelada con un cargo de ${formatCop(updated.cancellationFee)}.`
        : `Reserva ${updated.code} cancelada sin cargo.`,
    );
  }

  private act(
    reservation: Reservation,
    request: ReturnType<ReservationsService['confirm']>,
    message: (updated: Reservation) => string,
  ): void {
    this.busyId.set(reservation.id);
    this.error.set(null);
    this.notice.set(null);
    request.subscribe({
      next: (updated) => {
        this.busyId.set(null);
        this.notice.set(message(updated));
        this.load();
      },
      error: (err: unknown) => {
        this.busyId.set(null);
        this.error.set(messageFrom(err));
      },
    });
  }

  private load(): void {
    this.loading.set(true);
    this.service.list(this.filter() || undefined).subscribe({
      next: (list) => {
        this.reservations.set(list);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.reservations.set([]);
        this.error.set(messageFrom(err, 'No se pudieron cargar las reservas.'));
        this.loading.set(false);
      },
    });
  }
}

function formatCop(value: number): string {
  return `$${Math.round(value).toLocaleString('es-CO')}`;
}
