import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { Room } from '../inventory/inventory.models';
import { InventoryService } from '../inventory/inventory.service';
import { Reservation } from '../reservations/reservation.models';
import { ReservationsService } from '../reservations/reservations.service';
import { messageFrom } from '../shared/http-error';
import {
  ConsumptionsSummary,
  RoomStock,
  SUPPLY_CATEGORIES,
  StockAlert,
  SupplyCategory,
  SupplyItem,
} from './supplies.models';
import { SuppliesService } from './supplies.service';

// RF-05: existencias por habitación, alertas de existencias bajas y consumos
// del minibar que se cargan a la cuenta de la reserva.
@Component({
  selector: 'app-supplies',
  imports: [ReactiveFormsModule, CurrencyPipe],
  templateUrl: './supplies.html',
  styleUrl: './supplies.css',
})
export class Supplies implements OnInit {
  private readonly service = inject(SuppliesService);
  private readonly inventory = inject(InventoryService);
  private readonly reservations = inject(ReservationsService);
  private readonly fb = inject(FormBuilder).nonNullable;
  protected readonly auth = inject(AuthService);

  protected readonly categories = SUPPLY_CATEGORIES;
  protected readonly items = signal<SupplyItem[]>([]);
  protected readonly alerts = signal<StockAlert[]>([]);
  protected readonly rooms = signal<Room[]>([]);
  protected readonly roomId = signal('');
  protected readonly stock = signal<RoomStock[]>([]);
  protected readonly reservation = signal<Reservation | null>(null);
  protected readonly summary = signal<ConsumptionsSummary | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);

  protected readonly minibar = computed(() =>
    this.items().filter((item) => item.category === 'Minibar'),
  );
  protected readonly selectedRoom = computed(
    () => this.rooms().find((room) => room.id === this.roomId()) ?? null,
  );
  protected readonly canConsume = computed(() => this.reservation()?.status === 'En curso');

  protected readonly searchForm = this.fb.group({
    code: ['', [Validators.required, Validators.maxLength(12)]],
  });

  protected readonly consumptionForm = this.fb.group({
    itemId: ['', Validators.required],
    quantity: [1, [Validators.required, Validators.min(1), Validators.max(50)]],
  });

  protected readonly itemForm = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(60)]],
    category: ['Minibar' as SupplyCategory, Validators.required],
    unitPrice: [0, [Validators.required, Validators.min(0)]],
    minStock: [1, [Validators.required, Validators.min(0)]],
  });

  ngOnInit(): void {
    this.loadItems();
    this.loadAlerts();
    this.inventory.listRooms().subscribe({
      next: (list) => this.rooms.set(list),
      error: (err: unknown) =>
        this.error.set(messageFrom(err, 'No se pudieron cargar las habitaciones.')),
    });
  }

  // ----- Existencias por habitación -----

  protected selectRoom(id: string): void {
    this.roomId.set(id);
    this.stock.set([]);
    if (id) {
      this.loadStock();
    }
  }

  protected saveStock(row: RoomStock, input: HTMLInputElement): void {
    const quantity = Number(input.value);
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 999) {
      this.error.set('La cantidad debe ser un número entero entre 0 y 999.');
      return;
    }
    const room = this.selectedRoom();
    this.run(
      this.service.setStock(this.roomId(), row.item.id, quantity),
      `${row.item.name}: ${quantity} en la habitación ${room?.number ?? ''}.`,
      () => {
        this.loadStock();
        this.loadAlerts();
      },
    );
  }

  // ----- Consumos del minibar -----

  protected search(): void {
    if (this.searchForm.invalid) {
      this.searchForm.markAllAsTouched();
      return;
    }
    const code = this.searchForm.getRawValue().code.trim();
    this.reservation.set(null);
    this.summary.set(null);
    this.run(this.reservations.findByCode(code), null, (found) => {
      this.reservation.set(found);
      this.loadSummary(found.id);
    });
  }

  protected addConsumption(): void {
    const reservation = this.reservation();
    if (!reservation || this.consumptionForm.invalid) {
      this.consumptionForm.markAllAsTouched();
      return;
    }
    const { itemId, quantity } = this.consumptionForm.getRawValue();
    this.run(
      this.service.addConsumption(reservation.id, itemId, Number(quantity)),
      null,
      (result) => {
        const left = `quedan ${result.remaining} en la habitación`;
        this.notice.set(
          `${result.consumption.quantity} × ${result.consumption.item.name} cargado a la cuenta; ${left}.` +
            (result.lowStock ? ' Existencia baja: hay que reponer.' : ''),
        );
        this.consumptionForm.reset();
        this.loadSummary(reservation.id);
        this.loadAlerts();
        if (this.roomId() === reservation.room?.id) {
          this.loadStock();
        }
      },
    );
  }

  // ----- Ítems (solo administrador) -----

  protected createItem(): void {
    if (this.itemForm.invalid) {
      this.itemForm.markAllAsTouched();
      return;
    }
    const value = this.itemForm.getRawValue();
    const data = {
      ...value,
      name: value.name.trim(),
      unitPrice: Number(value.unitPrice),
      minStock: Number(value.minStock),
    };
    this.run(this.service.createItem(data), `Ítem ${data.name} creado.`, () => {
      this.itemForm.reset();
      this.loadItems();
      this.loadAlerts();
    });
  }

  // ----- Comunes -----

  private run<T>(request: Observable<T>, message: string | null, done: (value: T) => void): void {
    this.busy.set(true);
    this.error.set(null);
    this.notice.set(null);
    request.subscribe({
      next: (value) => {
        this.busy.set(false);
        if (message) {
          this.notice.set(message);
        }
        done(value);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(messageFrom(err));
      },
    });
  }

  private loadItems(): void {
    this.service.listItems().subscribe({
      next: (list) => this.items.set(list),
      error: (err: unknown) =>
        this.error.set(messageFrom(err, 'No se pudieron cargar los ítems de dotación.')),
    });
  }

  private loadAlerts(): void {
    this.service.alerts().subscribe({
      next: (list) => this.alerts.set(list),
      error: (err: unknown) =>
        this.error.set(messageFrom(err, 'No se pudieron cargar las alertas.')),
    });
  }

  private loadStock(): void {
    this.service.roomStock(this.roomId()).subscribe({
      next: (list) => this.stock.set(list),
      error: (err: unknown) =>
        this.error.set(messageFrom(err, 'No se pudieron cargar las existencias.')),
    });
  }

  private loadSummary(reservationId: string): void {
    this.service.consumptions(reservationId).subscribe({
      next: (summary) => this.summary.set(summary),
      error: (err: unknown) =>
        this.error.set(messageFrom(err, 'No se pudieron cargar los consumos.')),
    });
  }
}
