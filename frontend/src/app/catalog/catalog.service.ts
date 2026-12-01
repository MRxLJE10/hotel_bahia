import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../api';
import { CatalogFilters, CatalogItem } from './catalog.models';

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);

  search(filters: CatalogFilters): Observable<CatalogItem[]> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined) {
        params = params.set(key, String(value));
      }
    }
    return this.http.get<CatalogItem[]>(`${API_URL}/catalog`, { params });
  }
}