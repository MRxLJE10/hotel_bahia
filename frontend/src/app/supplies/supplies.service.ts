import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../api';
import {
  ConsumptionResult,
  ConsumptionsSummary,
  RoomStock,
  StockAlert,
  SupplyItem,
  SupplyItemData,
} from './supplies.models';

// RF-05: dotación por habitación y consumos del minibar. Solo para el personal.
@Injectable({ providedIn: 'root' })
export class SuppliesService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/supplies`;

  listItems(): Observable<SupplyItem[]> {
    return this.http.get<SupplyItem[]>(this.url);
  }

  createItem(data: SupplyItemData): Observable<SupplyItem> {
    return this.http.post<SupplyItem>(this.url, data);
  }

  updateItem(id: string, data: Partial<SupplyItemData>): Observable<SupplyItem> {
    return this.http.patch<SupplyItem>(`${this.url}/${id}`, data);
  }

  alerts(): Observable<StockAlert[]> {
    return this.http.get<StockAlert[]>(`${this.url}/alerts`);
  }

  roomStock(roomId: string): Observable<RoomStock[]> {
    return this.http.get<RoomStock[]>(`${this.url}/rooms/${roomId}`);
  }

  setStock(roomId: string, itemId: string, quantity: number): Observable<RoomStock> {
    return this.http.put<RoomStock>(`${this.url}/rooms/${roomId}/${itemId}`, { quantity });
  }

  consumptions(reservationId: string): Observable<ConsumptionsSummary> {
    return this.http.get<ConsumptionsSummary>(
      `${API_URL}/reservations/${reservationId}/consumptions`,
    );
  }

  addConsumption(
    reservationId: string,
    itemId: string,
    quantity: number,
  ): Observable<ConsumptionResult> {
    return this.http.post<ConsumptionResult>(
      `${API_URL}/reservations/${reservationId}/consumptions`,
      { itemId, quantity },
    );
  }
}
