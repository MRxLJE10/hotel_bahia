import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { messageFrom } from '../shared/http-error';
import {
  ROOM_STATUSES,
  Room,
  RoomStatus,
  RoomType,
  RoomTypeData,
  splitList,
} from './inventory.models';
import { InventoryService } from './inventory.service';

// RF-04: el personal consulta tipos y habitaciones; el administrador los crea, edita y elimina.
@Component({
  selector: 'app-inventory',
  imports: [ReactiveFormsModule, CurrencyPipe],
  templateUrl: './inventory.html',
  styleUrl: './inventory.css',
})
export class Inventory implements OnInit {
  private readonly service = inject(InventoryService);
  private readonly fb = inject(FormBuilder).nonNullable;
  protected readonly auth = inject(AuthService);

  protected readonly statuses = ROOM_STATUSES;
  protected readonly types = signal<RoomType[]>([]);
  protected readonly rooms = signal<Room[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly editingTypeId = signal<string | null>(null);
  protected readonly statusFilter = signal<RoomStatus | ''>('');
  protected readonly typeFilter = signal('');

  protected readonly typeForm = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(60)]],
    capacity: [2, [Validators.required, Validators.min(1)]],
    rate: [0, [Validators.required, Validators.min(0)]],
    amenities: [''],
    imageUrls: [''],
  });

  protected readonly roomForm = this.fb.group({
    number: ['', [Validators.required, Validators.maxLength(10)]],
    roomTypeId: ['', Validators.required],
    status: ['Disponible' as RoomStatus, Validators.required],
  });

  ngOnInit(): void {
    this.loadTypes();
    this.loadRooms();
  }

  protected typeName(room: Room): string {
    return room.roomType?.name ?? this.types().find((t) => t.id === room.roomTypeId)?.name ?? '—';
  }

  // ----- Tipos de habitación -----

  protected editType(type: RoomType): void {
    this.editingTypeId.set(type.id);
    this.typeForm.setValue({
      name: type.name,
      capacity: type.capacity,
      rate: type.rate,
      amenities: type.amenities.join(', '),
      imageUrls: type.imageUrls.join('\n'),
    });
  }

  protected cancelTypeEdit(): void {
    this.editingTypeId.set(null);
    this.typeForm.reset();
  }

  protected saveType(): void {
    if (this.typeForm.invalid) {
      this.typeForm.markAllAsTouched();
      return;
    }
    const value = this.typeForm.getRawValue();
    const data: RoomTypeData = {
      name: value.name.trim(),
      capacity: Number(value.capacity),
      rate: Number(value.rate),
      amenities: splitList(value.amenities),
      imageUrls: splitList(value.imageUrls, /\s+/),
    };
    const id = this.editingTypeId();
    const request = id ? this.service.updateType(id, data) : this.service.createType(data);
    this.run(request, `Tipo ${data.name} ${id ? 'actualizado' : 'creado'}.`, () => {
      this.cancelTypeEdit();
      this.loadTypes();
      this.loadRooms();
    });
  }

  protected removeType(type: RoomType): void {
    if (
      !window.confirm(`¿Eliminar el tipo ${type.name}? Solo se puede si no tiene habitaciones.`)
    ) {
      return;
    }
    this.run(this.service.removeType(type.id), `Tipo ${type.name} eliminado.`, () => {
      if (this.editingTypeId() === type.id) {
        this.cancelTypeEdit();
      }
      this.loadTypes();
    });
  }

  // ----- Habitaciones -----

  protected setStatusFilter(value: string): void {
    this.statusFilter.set(value as RoomStatus | '');
    this.loadRooms();
  }

  protected setTypeFilter(value: string): void {
    this.typeFilter.set(value);
    this.loadRooms();
  }

  protected createRoom(): void {
    if (this.roomForm.invalid) {
      this.roomForm.markAllAsTouched();
      return;
    }
    const value = this.roomForm.getRawValue();
    const data = { ...value, number: value.number.trim() };
    this.run(this.service.createRoom(data), `Habitación ${data.number} creada.`, () => {
      this.roomForm.reset();
      this.loadRooms();
    });
  }

  protected changeStatus(room: Room, select: HTMLSelectElement): void {
    const status = select.value as RoomStatus;
    if (status === room.status) {
      return;
    }
    this.run(
      this.service.updateRoom(room.id, { status }),
      `Habitación ${room.number}: ${status}.`,
      () => this.loadRooms(),
      // Si falla, el selector vuelve a mostrar el estado que sigue guardado.
      () => (select.value = room.status),
    );
  }

  protected removeRoom(room: Room): void {
    if (!window.confirm(`¿Eliminar la habitación ${room.number}?`)) {
      return;
    }
    this.run(this.service.removeRoom(room.id), `Habitación ${room.number} eliminada.`, () =>
      this.loadRooms(),
    );
  }

  // ----- Comunes -----

  private run<T>(
    request: Observable<T>,
    message: string,
    done: () => void,
    failed: () => void = () => undefined,
  ): void {
    this.busy.set(true);
    this.error.set(null);
    this.notice.set(null);
    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.notice.set(message);
        done();
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(messageFrom(err));
        failed();
      },
    });
  }

  private loadTypes(): void {
    this.service.listTypes().subscribe({
      next: (list) => this.types.set(list),
      error: (err: unknown) =>
        this.error.set(messageFrom(err, 'No se pudieron cargar los tipos de habitación.')),
    });
  }

  private loadRooms(): void {
    this.loading.set(true);
    this.service
      .listRooms({
        status: this.statusFilter() || undefined,
        roomTypeId: this.typeFilter() || undefined,
      })
      .subscribe({
        next: (list) => {
          this.rooms.set(list);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.rooms.set([]);
          this.error.set(messageFrom(err, 'No se pudieron cargar las habitaciones.'));
          this.loading.set(false);
        },
      });
  }
}
