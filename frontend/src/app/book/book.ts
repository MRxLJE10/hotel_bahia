import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FreeRoom, FreeRooms } from '../availability/availability.models';
import { AvailabilityService } from '../availability/availability.service';
import { AuthService } from '../auth/auth.service';
import { CatalogService } from '../catalog/catalog.service';
import { roomImage } from '../catalog/room-image';
import { Reservation } from '../reservations/reservation.models';
import { ReservationsService } from '../reservations/reservations.service';
import { addDays, hotelToday, messageFrom } from '../shared/http-error';

@Component({
  selector: 'app-book',
  imports: [ReactiveFormsModule, CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './book.html',
  styleUrl: './book.css',
})
export class Book implements OnInit {
  private readonly availability = inject(AvailabilityService);
  private readonly reservations = inject(ReservationsService);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);

  private readonly catalog = inject(CatalogService);
  protected readonly today = hotelToday();
  protected readonly typeOptions = signal<string[]>([]);
  // Imágenes cargadas por el administrador, por nombre de tipo (vienen del catálogo).
  private readonly imagesByType = signal(new Map<string, readonly string[]>());
  protected readonly result = signal<FreeRooms | null>(null);
  protected readonly searching = signal(false);
  protected readonly bookingRoomId = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly booked = signal<Reservation | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    checkIn: [addDays(this.today, 1), Validators.required],
    checkOut: [addDays(this.today, 2), Validators.required],
    guests: [1, [Validators.required, Validators.min(1)]],
    type: [inject(ActivatedRoute).snapshot.queryParamMap.get('tipo') ?? ''],
  });

  // Agrupa las habitaciones libres por tipo para mostrarlas juntas.
  protected readonly groups = computed(() => {
    const rooms = this.result()?.rooms ?? [];
    const byType = new Map<string, FreeRoom[]>();
    for (const room of rooms) {
      byType.set(room.roomType.name, [...(byType.get(room.roomType.name) ?? []), room]);
    }
    const images = this.imagesByType();
    return [...byType.entries()].map(([name, list]) => ({
      name,
      image: roomImage(name, images.get(name) ?? []),
      type: list[0].roomType,
      rooms: list,
    }));
  });

  ngOnInit(): void {
    // Las opciones del filtro "Tipo" salen del catálogo.
    this.catalog.search({}).subscribe({
      next: (items) => {
        this.typeOptions.set(items.map((item) => item.name));
        this.imagesByType.set(new Map(items.map((item) => [item.name, item.imageUrls ?? []])));
      },
      error: () => this.typeOptions.set([]),
    });
  }

  protected search(): void {
    this.error.set(null);
    this.booked.set(null);
    this.refresh();
  }

  // Consulta de nuevo sin borrar el aviso que haya en pantalla.
  private refresh(): void {
    const { checkIn, checkOut, guests, type } = this.form.getRawValue();
    this.searching.set(true);
    this.availability.freeRooms({ checkIn, checkOut, guests, type: type || undefined }).subscribe({
      next: (result) => {
        this.result.set(result);
        this.searching.set(false);
      },
      error: (err: unknown) => {
        this.result.set(null);
        this.error.set(messageFrom(err, 'No se pudo consultar la disponibilidad.'));
        this.searching.set(false);
      },
    });
  }

  protected book(room: FreeRoom): void {
    if (!this.auth.isLoggedIn()) {
      void this.router.navigate(['/ingresar'], { queryParams: { volver: '/reservar' } });
      return;
    }
    const { checkIn, checkOut, guests } = this.form.getRawValue();
    this.bookingRoomId.set(room.id);
    this.error.set(null);
    this.reservations.create({ roomId: room.id, checkIn, checkOut, guests }).subscribe({
      next: (reservation) => {
        this.bookingRoomId.set(null);
        this.booked.set(reservation);
        this.result.set(null);
      },
      error: (err: unknown) => {
        this.bookingRoomId.set(null);
        this.error.set(messageFrom(err, 'No se pudo crear la reserva.'));
        // Puede que otra persona la haya tomado: se actualiza la lista.
        this.refresh();
      },
    });
  }
}
