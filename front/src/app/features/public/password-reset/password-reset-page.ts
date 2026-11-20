import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../shared/auth/auth.service';
@Component({
  selector: 'app-password-reset',
  imports: [RouterLink, ReactiveFormsModule],
  template: ` <main class="container" style="max-width:36rem;padding-block:3rem">
    <h1>Restablecer contraseña</h1>
    @if (success()) {
      <p role="status">Contraseña actualizada. Inicia sesión con tu nueva contraseña.</p>
    } @else {
      <form [formGroup]="form" (ngSubmit)="submit()">
        <label for="new-password">Nueva contraseña</label
        ><input
          id="new-password"
          formControlName="password"
          type="password"
          autocomplete="new-password"
          required
          minlength="8"
        />
        <label for="new-password-confirmation">Confirmar contraseña</label
        ><input
          id="new-password-confirmation"
          formControlName="confirmation"
          type="password"
          autocomplete="new-password"
          required
        />
        <button
          class="button button-primary"
          [disabled]="pending() || form.invalid || !auth.recovery()"
        >
          Guardar contraseña
        </button>
      </form>
    }
    @if (error()) {
      <p role="alert">{{ error() }}</p>
    }
    @if (!auth.recovery() && !success()) {
      <p>Abre un enlace de recuperación válido. Si expiró, solicita otro.</p>
    }
    <a routerLink="/recuperar-contrasena">Solicitar otro enlace</a> ·
    <a routerLink="/login">Iniciar sesión</a>
  </main>`,
})
export class PasswordResetPage {
  protected readonly auth = inject(AuthService);
  protected readonly pending = signal(false);
  protected readonly success = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmation: ['', Validators.required],
  });
  protected async submit() {
    if (this.pending() || this.form.invalid) return;
    this.error.set('');
    const v = this.form.getRawValue();
    if (v.password !== v.confirmation) {
      this.error.set('Las contraseñas no coinciden.');
      return;
    }
    this.pending.set(true);
    try {
      await this.auth.resetPassword(v.password);
      this.success.set(true);
      this.form.reset();
    } catch (error) {
      this.error.set(
        error instanceof Error ? error.message : 'No se pudo actualizar la contraseña.',
      );
    } finally {
      this.pending.set(false);
    }
  }
}
