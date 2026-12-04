import { Component, inject, signal, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_URL } from './api';
import { Catalog } from './catalog/catalog';

interface VersionInfo {
  version: string;
  commit: string;
}

@Component({
  selector: 'app-root',
  imports: [Catalog],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  private readonly http = inject(HttpClient);
  protected readonly info = signal<VersionInfo | null>(null);
  protected readonly error = signal(false);

  ngOnInit() {
    this.http.get<VersionInfo>(`${API_URL}/version`).subscribe({
      next: (data) => this.info.set(data),
      error: () => this.error.set(true),
    });
  }
}