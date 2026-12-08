import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthResponse } from '../auth/auth.models';
import { AuthService } from '../auth/auth.service';
import { messageFrom } from '../shared/http-error';

type Mode = 'login' | 'register';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly mode = signal<Mode>('login');
  protected readonly sending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly expired = this.route.snapshot.queryParamMap.has('vencida');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    fullName: [''],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  protected setMode(mode: Mode): void {
    this.mode.set(mode);
    this.error.set(null);
    const fullName = this.form.controls.fullName;
    const password = this.form.controls.password;
    if (mode === 'register') {
      fullName.setValidators([Validators.required]);
      password.setValidators([Validators.required, Validators.minLength(8)]);
    } else {
      fullName.clearValidators();
      password.setValidators([Validators.required]);
    }
    fullName.updateValueAndValidity();
    password.updateValueAndValidity();
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { fullName, email, password } = this.form.getRawValue();
    const request: Observable<AuthResponse> =
      this.mode() === 'login'
        ? this.auth.login(email, password)
        : this.auth.register({ fullName, email, password });

    this.sending.set(true);
    this.error.set(null);
    request.subscribe({
      next: (res) => {
        this.sending.set(false);
        const back = this.route.snapshot.queryParamMap.get('volver');
        const home = res.user.role === 'Huesped' ? '/reservar' : '/reservas';
        void this.router.navigateByUrl(back ?? home);
      },
      error: (err: unknown) => {
        this.sending.set(false);
        this.error.set(
          messageFrom(
            err,
            this.mode() === 'login' ? 'No se pudo ingresar.' : 'No se pudo crear la cuenta.',
          ),
        );
      },
    });
  }

  protected invalid(name: 'fullName' | 'email' | 'password'): boolean {
    const control = this.form.controls[name];
    return control.invalid && control.touched;
  }
}
