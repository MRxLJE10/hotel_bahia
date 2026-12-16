import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { shiftMonth, monthLabel } from '../calendar/calendar';
import { messageFrom, hotelToday } from '../shared/http-error';
import {
  DailyOccupancy,
  MonthlyRevenue,
  RESERVATION_STATUS_ORDER,
  StatusCount,
} from './panel.models';
import { PanelService } from './panel.service';

// RF-07: ocupación diaria, ingresos por mes y reservas por estado.
@Component({
  selector: 'app-panel',
  imports: [CurrencyPipe],
  templateUrl: './panel.html',
  styleUrl: './panel.css',
})
export class Panel implements OnInit {
  private readonly service = inject(PanelService);

  protected readonly today = hotelToday();
  protected readonly month = signal(this.today.slice(0, 7));
  protected readonly year = signal(Number(this.today.slice(0, 4)));
  protected readonly label = computed(() => monthLabel(this.month()));

  protected readonly days = signal<DailyOccupancy[]>([]);
  protected readonly months = signal<MonthlyRevenue[]>([]);
  protected readonly statuses = signal<StatusCount[]>([]);
  protected readonly error = signal<string | null>(null);

  // Promedio de ocupación del mes, sin contar los días sin habitaciones en servicio.
  protected readonly averagePercent = computed(() => {
    const measured = this.days().filter((d) => d.occupancyPercent !== null);
    if (measured.length === 0) {
      return null;
    }
    const sum = measured.reduce((total, d) => total + (d.occupancyPercent ?? 0), 0);
    return Math.round((sum / measured.length) * 10) / 10;
  });

  protected readonly maxRevenue = computed(() =>
    Math.max(1, ...this.months().map((m) => m.amount)),
  );

  protected readonly statusOrder = RESERVATION_STATUS_ORDER;

  ngOnInit(): void {
    this.loadOccupancy();
    this.loadRevenue();
    this.loadStatuses();
  }

  protected moveMonth(delta: number): void {
    this.month.set(shiftMonth(this.month(), delta));
    this.loadOccupancy();
  }

  protected moveYear(delta: number): void {
    this.year.set(this.year() + delta);
    this.loadRevenue();
  }

  protected day(date: string): number {
    return Number(date.slice(8, 10));
  }

  protected monthName(month: string): string {
    return monthLabel(month).split(' de ')[0];
  }

  protected countOf(status: string): number {
    return this.statuses().find((s) => s.status === status)?.count ?? 0;
  }

  protected totalReservations(): number {
    return this.statuses().reduce((sum, s) => sum + s.count, 0);
  }

  private loadOccupancy(): void {
    this.service.occupancy(this.month()).subscribe({
      next: (data) => this.days.set(data.days),
      error: (err: unknown) => this.error.set(messageFrom(err, 'No se pudo cargar la ocupación.')),
    });
  }

  private loadRevenue(): void {
    this.service.revenue(this.year()).subscribe({
      next: (data) => this.months.set(data.months),
      error: (err: unknown) =>
        this.error.set(messageFrom(err, 'No se pudieron cargar los ingresos.')),
    });
  }

  private loadStatuses(): void {
    this.service.byStatus().subscribe({
      next: (data) => this.statuses.set(data),
      error: (err: unknown) =>
        this.error.set(messageFrom(err, 'No se pudieron cargar las reservas.')),
    });
  }
}
