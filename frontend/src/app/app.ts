import { Component, inject, signal, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';

interface VersionInfo {
  version: string;
  commit: string;
}

@Component({
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  private readonly http = inject(HttpClient);
  protected readonly info = signal<VersionInfo | null>(null);
  protected readonly error = signal(false);

  ngOnInit() {
    this.http.get<VersionInfo>('http://localhost:3000/version').subscribe({
      next: (data) => this.info.set(data),
      error: () => this.error.set(true),
    });
  }
}