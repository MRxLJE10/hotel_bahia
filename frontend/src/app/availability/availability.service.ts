import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../api';
import { AvailabilityQuery, FreeRooms, OccupancyCalendar } from './availability.models';

@Injectable({ providedIn: 'root' })
export class AvailabilityService {
  private readonly http = inject(HttpClient);

  freeRooms(query: AvailabilityQuery): Observable<FreeRooms> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return this.http.get<FreeRooms>(`${API_URL}/availability`, { params });
  }

  calendar(month: string): Observable<OccupancyCalendar> {
    return this.http.get<OccupancyCalendar>(`${API_URL}/availability/calendar`, {
      params: { month },
    });
  }
}
