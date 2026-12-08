import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CalendarNight, OccupancyCalendar } from '../availability/availability.models';
import { AvailabilityService } from '../availability/availability.service';
import { RESERVATION_STATUSES } from '../reservations/reservation.models';
import { hotelToday, messageFrom } from '../shared/http-error';

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export function shiftMonth(month: string, delta: number): string {
  const [year, m] = month.split('-').map(Number);
  const index = year * 12 + (m - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

// Una celda del calendario: una noche libre o una reserva que abarca `span` noches seguidas.
export interface CalendarCell {
  index: number;
  span: number;
  night: CalendarNight | null;
}

export function toCells(nights: (CalendarNight | null)[]): CalendarCell[] {
  const cells: CalendarCell[] = [];
  nights.forEach((night, index) => {
    const last = cells[cells.length - 1];
    if (night && last?.night?.reservationId === night.reservationId) {
      last.span++;
    } else {
      cells.push({ index, span: 1, night });
    }
  });
  return cells;
}

export function monthLabel(month: string): string {
  const [year, m] = month.split('-').map(Number);
  return `${MONTHS[m - 1]} de ${year}`;
}

@Component({
  selector: 'app-calendar',
  templateUrl: './calendar.html',
  styleUrl: './calendar.css',
})
export class Calendar implements OnInit {
  private readonly service = inject(AvailabilityService);

  protected readonly today = hotelToday();
  protected readonly month = signal(this.today.slice(0, 7));
  protected readonly label = computed(() => monthLabel(this.month()));
  protected readonly data = signal<OccupancyCalendar | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly legend = RESERVATION_STATUSES.filter((s) => s !== 'Cancelada');
  protected readonly rows = computed(() =>
    (this.data()?.rooms ?? []).map((room) => ({ room, cells: toCells(room.nights) })),
  );

  ngOnInit(): void {
    this.load();
  }

  protected move(delta: number): void {
    this.month.set(shiftMonth(this.month(), delta));
    this.load();
  }

  protected goToday(): void {
    this.month.set(this.today.slice(0, 7));
    this.load();
  }

  protected day(date: string): number {
    return Number(date.slice(8, 10));
  }

  protected isWeekend(date: string): boolean {
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    return weekday === 0 || weekday === 6;
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service.calendar(this.month()).subscribe({
      next: (data) => {
        this.data.set(data);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.data.set(null);
        this.error.set(messageFrom(err, 'No se pudo cargar el calendario.'));
        this.loading.set(false);
      },
    });
  }
}
