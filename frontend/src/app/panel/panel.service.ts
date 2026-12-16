import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../api';
import { OccupancyPanel, RevenuePanel, StatusCount } from './panel.models';

@Injectable({ providedIn: 'root' })
export class PanelService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/dashboard`;

  occupancy(month: string): Observable<OccupancyPanel> {
    return this.http.get<OccupancyPanel>(`${this.url}/occupancy`, {
      params: new HttpParams().set('month', month),
    });
  }

  revenue(year: number): Observable<RevenuePanel> {
    return this.http.get<RevenuePanel>(`${this.url}/revenue`, {
      params: new HttpParams().set('year', year),
    });
  }

  byStatus(): Observable<StatusCount[]> {
    return this.http.get<StatusCount[]>(`${this.url}/reservations-by-status`);
  }
}
