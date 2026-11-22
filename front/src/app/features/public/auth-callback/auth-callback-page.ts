import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService, type RegistrationPolicy } from '../../../shared/auth/auth.service';
@Component({
  selector: 'app-auth-callback',
  imports: [RouterLink, ReactiveFormsModule],
  template: ` <main class="container" style="padding-block:3rem">
    <h1>Confirmación de cuenta</h1>
    @if (pending()) {
      <p role="status">Verificando la sesión…</p>
    }
    @if (error()) {
      <p role="alert">{{ error() }}</p>
    }
    @if (auth.hasSession() && !auth.isActive() && !auth.recovery()) {
      <h2>Completar registro</h2>
      <form [formGroup]="form" (ngSubmit)="complete()">
        <label for="complete-username">Nombre de usuario</label
        ><input
          id="complete-username"
          formControlName="username"
          autocomplete="username"
          maxlength="40"
          required
        />
        <label for="complete-password">Contraseña para tu cuenta (opcional si ya tienes una)</label>
        <input
          id="complete-password"
          type="password"
          formControlName="password"
          autocomplete="new-password"
          minlength="8"
          maxlength="128"
        />
        <p>Si recibiste una invitación, puedes definir aquí tu contraseña. Solo tú la conocerás.</p>
        <label
          ><input type="checkbox" formControlName="terms" />Acepto los
          <a routerLink="/terminos-y-condiciones" target="_blank" rel="noopener"
            >Términos y Condiciones</a
          >.</label
        >
        <label
          ><input type="checkbox" formControlName="privacy" />He leído la
          <a routerLink="/politica-de-privacidad" target="_blank" rel="noopener"
            >Política de Privacidad</a
          >.</label
        >
        <button
          class="button button-primary"
          [disabled]="pending() || form.invalid || !policy()?.registrationEnabled"
        >
          Completar registro
        </button>
      </form>
    }
    @if (auth.hasSession()) {
      <button type="button" class="button" (click)="leave()" [disabled]="pending()">
        Cerrar sesión
      </button>
    }
    <a routerLink="/login">Volver al inicio de sesión</a>
  </main>`,
})
export class AuthCallbackPage {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly policy = signal<RegistrationPolicy | null>(null);
  protected readonly pending = signal(true);
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    username: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9_]{3,40}$/)]],
    terms: [false, Validators.requiredTrue],
    privacy: [false, Validators.requiredTrue],
    password: ['', [Validators.minLength(8), Validators.maxLength(128)]],
  });
  constructor() {
    void this.finish();
    if (this.auth.real)
      void this.auth
        .policy()
        .then((p) => this.policy.set(p))
        .catch(() => {});
  }
  protected async leave() {
    this.pending.set(true);
    try {
      await this.auth.end();
      await this.router.navigateByUrl('/login', { replaceUrl: true });
    } finally {
      this.pending.set(false);
    }
  }
  private async finish() {
    try {
      if (this.auth.real) await this.auth.restoreCallbackSession();
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudo verificar el enlace.');
    }
    await this.auth.ensureReady();
    this.pending.set(false);
    if (this.auth.recovery())
      await this.router.navigateByUrl('/restablecer-contrasena', { replaceUrl: true });
    else if (this.auth.isActive())
      await this.router.navigateByUrl(this.auth.isAdmin() ? '/admin/usuarios' : '/home', {
        replaceUrl: true,
      });
    else
      this.error.set(
        this.auth.error() ||
          'El enlace no está disponible o expiró. Inicia sesión o solicita un nuevo enlace.',
      );
  }
  protected async complete() {
    if (this.pending() || this.form.invalid) return;
    this.pending.set(true);
    try {
      const v = this.form.getRawValue();
      await this.auth.completeRegistration(
        v.username,
        v.terms,
        v.privacy,
        this.policy() ?? undefined,
        v.password || undefined,
      );
      await this.router.navigateByUrl(this.auth.isAdmin() ? '/admin/usuarios' : '/home', {
        replaceUrl: true,
      });
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudo completar el registro.');
    } finally {
      this.pending.set(false);
    }
  }
}
