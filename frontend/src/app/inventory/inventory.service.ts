import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../api';
import { Room, RoomData, RoomFilters, RoomType, RoomTypeData } from './inventory.models';

// RF-04: tipos de habitación y habitaciones. Leer es para el personal; cambiar, para el administrador.
@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly http = inject(HttpClient);
  private readonly typesUrl = `${API_URL}/room-types`;
  private readonly roomsUrl = `${API_URL}/rooms`;

  listTypes(): Observable<RoomType[]> {
    return this.http.get<RoomType[]>(this.typesUrl);
  }

  createType(data: RoomTypeData): Observable<RoomType> {
    return this.http.post<RoomType>(this.typesUrl, data);
  }

  updateType(id: string, data: Partial<RoomTypeData>): Observable<RoomType> {
    return this.http.patch<RoomType>(`${this.typesUrl}/${id}`, data);
  }

  removeType(id: string): Observable<void> {
    return this.http.delete<void>(`${this.typesUrl}/${id}`);
  }

  listRooms(filters: RoomFilters = {}): Observable<Room[]> {
    let params = new HttpParams();
    if (filters.status) {
      params = params.set('status', filters.status);
    }
    if (filters.roomTypeId) {
      params = params.set('roomTypeId', filters.roomTypeId);
    }
    return this.http.get<Room[]>(this.roomsUrl, { params });
  }

  createRoom(data: RoomData): Observable<Room> {
    return this.http.post<Room>(this.roomsUrl, data);
  }

  updateRoom(id: string, data: Partial<RoomData>): Observable<Room> {
    return this.http.patch<Room>(`${this.roomsUrl}/${id}`, data);
  }

  removeRoom(id: string): Observable<void> {
    return this.http.delete<void>(`${this.roomsUrl}/${id}`);
  }
}
