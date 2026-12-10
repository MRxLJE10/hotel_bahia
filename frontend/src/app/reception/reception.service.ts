import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../api';
import { Reservation } from '../reservations/reservation.models';
import { RoomChange, RoomOption } from './reception.models';

// RF-06: check-in, check-out y cambio de habitación. Solo para el personal.
@Injectable({ providedIn: 'root' })
export class ReceptionService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/reservations`;

  checkIn(id: string): Observable<Reservation> {
    return this.http.patch<Reservation>(`${this.url}/${id}/check-in`, {});
  }

  checkOut(id: string): Observable<Reservation> {
    return this.http.patch<Reservation>(`${this.url}/${id}/check-out`, {});
  }

  roomOptions(id: string): Observable<RoomOption[]> {
    return this.http.get<RoomOption[]>(`${this.url}/${id}/room-options`);
  }

  changeRoom(id: string, roomId: string, reason?: string): Observable<Reservation> {
    const body = reason ? { roomId, reason } : { roomId };
    return this.http.patch<Reservation>(`${this.url}/${id}/change-room`, body);
  }

  // Cuenta de la reserva (hospedaje + consumos) en PDF.
  accountPdf(id: string): Observable<Blob> {
    return this.http.get(`${this.url}/${id}/account/pdf`, { responseType: 'blob' });
  }

  roomChanges(id: string): Observable<RoomChange[]> {
    return this.http.get<RoomChange[]>(`${this.url}/${id}/room-changes`);
  }
}
