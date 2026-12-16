import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { messageFrom } from '../shared/http-error';
import { Season, SeasonData } from './seasons.models';
import { SeasonsService } from './seasons.service';

const EMPTY: SeasonData = { name: '', startDate: '', endDate: '', surchargePercent: 0 };

// Temporadas altas (funcionalidad extra de P5): solo el Administrador.
@Component({
  selector: 'app-seasons',
  imports: [FormsModule],
  templateUrl: './seasons.html',
  styleUrl: './seasons.css',
})
export class Seasons implements OnInit {
  private readonly service = inject(SeasonsService);

  protected readonly seasons = signal<Season[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly editingId = signal<string | null>(null);
  protected form: SeasonData = { ...EMPTY };

  ngOnInit(): void {
    this.load();
  }

  protected edit(season: Season): void {
    this.editingId.set(season.id);
    this.form = {
      name: season.name,
      startDate: season.startDate,
      endDate: season.endDate,
      surchargePercent: season.surchargePercent,
    };
  }

  protected cancelEdit(): void {
    this.editingId.set(null);
    this.form = { ...EMPTY };
  }

  protected save(): void {
    this.error.set(null);
    const id = this.editingId();
    const request = id ? this.service.update(id, this.form) : this.service.create(this.form);
    request.subscribe({
      next: () => {
        this.cancelEdit();
        this.load();
      },
      error: (err: unknown) => this.error.set(messageFrom(err, 'No se pudo guardar la temporada.')),
    });
  }

  protected remove(season: Season): void {
    this.error.set(null);
    this.service.remove(season.id).subscribe({
      next: () => this.load(),
      error: (err: unknown) =>
        this.error.set(messageFrom(err, 'No se pudo eliminar la temporada.')),
    });
  }

  private load(): void {
    this.service.list().subscribe({
      next: (data) => this.seasons.set(data),
      error: (err: unknown) =>
        this.error.set(messageFrom(err, 'No se pudieron cargar las temporadas.')),
    });
  }
}
