import { CurrencyPipe, DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, forkJoin } from 'rxjs';
import { Reservation } from '../reservations/reservation.models';
import { ReservationsService } from '../reservations/reservations.service';
import { hotelToday, messageFrom } from '../shared/http-error';
import { RoomOption, isArrivalDue, isDepartureDue } from './reception.models';
import { ReceptionService } from './reception.service';

// RF-06: recepción. Llegadas para check-in, huéspedes alojados para
// check-out y cambio de habitación.
@Component({
  selector: 'app-reception',
  imports: [ReactiveFormsModule, DatePipe, CurrencyPipe, NgTemplateOutlet],
  templateUrl: './reception.html',
  styleUrl: './reception.css',
})
export class Reception implements OnInit {
  private readonly reservations = inject(ReservationsService);
  private readonly service = inject(ReceptionService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly today = hotelToday();
  protected readonly confirmed = signal<Reservation[]>([]);
  protected readonly staying = signal<Reservation[]>([]);
  protected readonly loading = signal(true);
  protected readonly busyId = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);

  // Reserva que se está cambiando de habitación y sus opciones.
  protected readonly moving = signal<Reservation | null>(null);
  protected readonly options = signal<RoomOption[] | null>(null);

  protected readonly arrivals = computed(() =>
    this.confirmed().filter((r) => isArrivalDue(r, this.today)),
  );
  protected readonly upcoming = computed(() =>
    this.confirmed().filter((r) => r.checkIn > this.today),
  );
  protected readonly isDepartureDue = isDepartureDue;

  protected readonly moveForm = this.fb.group({
    roomId: ['', Validators.required],
    reason: ['', Validators.maxLength(200)],
  });

  ngOnInit(): void {
    this.load();
  }

  protected checkIn(reservation: Reservation): void {
    this.act(
      reservation,
      this.service.checkIn(reservation.id),
      (r) =>
        `Check-in de ${r.code}: ${guestName(r)} quedó alojado en la habitación ${r.room?.number}.`,
    );
  }

  protected checkOut(reservation: Reservation): void {
    const sure = window.confirm(
      `¿Hacer check-out de ${reservation.code} (${guestName(reservation)}, habitación ${reservation.room?.number})?`,
    );
    if (!sure) {
      return;
    }
    this.act(
      reservation,
      this.service.checkOut(reservation.id),
      (r) => `Check-out de ${r.code}. La habitación ${r.room?.number} quedó en limpieza.`,
    );
  }

  protected startMove(reservation: Reservation): void {
    this.moving.set(reservation);
    this.options.set(null);
    this.moveForm.reset();
    this.error.set(null);
    this.service.roomOptions(reservation.id).subscribe({
      next: (list) => this.options.set(list),
      error: (err: unknown) => {
        this.moving.set(null);
        this.error.set(messageFrom(err, 'No se pudieron cargar las habitaciones disponibles.'));
      },
    });
  }

  protected cancelMove(): void {
    this.moving.set(null);
    this.options.set(null);
  }

  protected confirmMove(): void {
    const reservation = this.moving();
    if (!reservation || this.moveForm.invalid) {
      this.moveForm.markAllAsTouched();
      return;
    }
    const { roomId, reason } = this.moveForm.getRawValue();
    const from = reservation.room?.number;
    this.act(
      reservation,
      this.service.changeRoom(reservation.id, roomId, reason.trim() || undefined),
      (r) => `${r.code} pasó de la habitación ${from} a la ${r.room?.number}.`,
      () => this.cancelMove(),
    );
  }

  private act(
    reservation: Reservation,
    request: Observable<Reservation>,
    message: (updated: Reservation) => string,
    done: () => void = () => undefined,
  ): void {
    this.busyId.set(reservation.id);
    this.error.set(null);
    this.notice.set(null);
    request.subscribe({
      next: (updated) => {
        this.busyId.set(null);
        this.notice.set(message(updated));
        done();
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
    forkJoin([this.reservations.list('Confirmada'), this.reservations.list('En curso')]).subscribe({
      next: ([confirmed, staying]) => {
        this.confirmed.set(confirmed);
        this.staying.set(staying);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(messageFrom(err, 'No se pudieron cargar las reservas.'));
        this.loading.set(false);
      },
    });
  }
}

function guestName(reservation: Reservation): string {
  return reservation.guest.fullName || reservation.guest.email;
}
