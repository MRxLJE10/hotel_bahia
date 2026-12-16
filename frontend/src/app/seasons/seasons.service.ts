import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../api';
import { Season, SeasonData } from './seasons.models';

@Injectable({ providedIn: 'root' })
export class SeasonsService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/seasons`;

  list(): Observable<Season[]> {
    return this.http.get<Season[]>(this.url);
  }

  create(data: SeasonData): Observable<Season> {
    return this.http.post<Season>(this.url, data);
  }

  update(id: string, data: Partial<SeasonData>): Observable<Season> {
    return this.http.patch<Season>(`${this.url}/${id}`, data);
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
