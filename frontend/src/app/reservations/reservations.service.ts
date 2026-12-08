import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../api';
import { NewReservation, Reservation, ReservationStatus } from './reservation.models';

@Injectable({ providedIn: 'root' })
export class ReservationsService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/reservations`;

  create(data: NewReservation): Observable<Reservation> {
    return this.http.post<Reservation>(this.url, data);
  }

  // El huésped recibe solo las suyas; el personal, todas.
  list(status?: ReservationStatus): Observable<Reservation[]> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<Reservation[]>(this.url, { params });
  }

  findByCode(code: string): Observable<Reservation> {
    return this.http.get<Reservation>(`${this.url}/code/${encodeURIComponent(code.trim())}`);
  }

  confirm(id: string): Observable<Reservation> {
    return this.http.patch<Reservation>(`${this.url}/${id}/confirm`, {});
  }

  cancel(id: string): Observable<Reservation> {
    return this.http.patch<Reservation>(`${this.url}/${id}/cancel`, {});
  }
}
