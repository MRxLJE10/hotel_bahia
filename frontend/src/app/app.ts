import { Component, inject, signal, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { API_URL } from './api';
import { AuthService } from './auth/auth.service';

interface VersionInfo {
  version: string;
  commit: string;
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  protected readonly info = signal<VersionInfo | null>(null);
  protected readonly error = signal(false);

  ngOnInit() {
    this.http.get<VersionInfo>(`${API_URL}/version`).subscribe({
      next: (data) => this.info.set(data),
      error: () => this.error.set(true),
    });
  }

  protected logout() {
    this.auth.logout();
    void this.router.navigate(['/']);
  }
}
