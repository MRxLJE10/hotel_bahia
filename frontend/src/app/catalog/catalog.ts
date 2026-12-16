import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogFilters, CatalogItem } from './catalog.models';
import { CatalogService } from './catalog.service';
import { CatalogHero } from './hero/hero';
import { roomImage } from './room-image';

@Component({
  selector: 'app-catalog',
  imports: [CurrencyPipe, RouterLink, CatalogHero],
  templateUrl: './catalog.html',
  styleUrl: './catalog.css',
})
export class Catalog implements OnInit {
  private readonly service = inject(CatalogService);
  protected readonly roomImage = roomImage;
  protected readonly items = signal<CatalogItem[]>([]);
  protected readonly typeOptions = signal<string[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit() {
    this.load({});
  }

  protected search(event: Event) {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    this.load({
      guests: this.toNumber(data.get('guests')),
      type: this.toText(data.get('type')),
      minPrice: this.toNumber(data.get('minPrice')),
      maxPrice: this.toNumber(data.get('maxPrice')),
      checkIn: this.toText(data.get('checkIn')),
      checkOut: this.toText(data.get('checkOut')),
    });
  }

  protected clear(form: HTMLFormElement) {
    form.reset();
    this.load({});
  }

  private load(filters: CatalogFilters) {
    this.loading.set(true);
    this.error.set(null);
    const unfiltered = Object.values(filters).every((value) => value === undefined);
    this.service.search(filters).subscribe({
      next: (items) => {
        this.items.set(items);
        if (unfiltered) {
          // Las opciones del filtro "Tipo" salen de la consulta sin filtros.
          this.typeOptions.set(items.map((item) => item.name));
        }
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.items.set([]);
        this.error.set(this.messageFrom(err));
        this.loading.set(false);
      },
    });
  }

  private messageFrom(err: HttpErrorResponse): string {
    if (err.status === 400) {
      const body = err.error as { message?: string | string[] } | null;
      const message = body?.message;
      return Array.isArray(message) ? message.join('. ') : (message ?? 'Revisa los filtros.');
    }
    return 'No se pudo conectar con el backend.';
  }

  private toText(value: FormDataEntryValue | null): string | undefined {
    return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
  }

  private toNumber(value: FormDataEntryValue | null): number | undefined {
    const text = this.toText(value);
    return text === undefined ? undefined : Number(text);
  }
}
