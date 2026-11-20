import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { Icon } from '../../../shared/components/icon/icon';
import { SkipToContent } from '../../../shared/directives/skip-to-content';
import { demoReturnDestination } from '../../../shared/session/demo-session.guards';
import { AuthService } from '../../../shared/auth/auth.service';
@Component({
  selector: 'app-password-recovery-page',
  imports: [ReactiveFormsModule, RouterLink, Icon, SkipToContent],
  templateUrl: './password-recovery-page.html',
  styleUrl: './password-recovery-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordRecoveryPage {
  protected readonly auth = inject(AuthService);
  protected readonly authError = signal('');
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  protected readonly returnDestination = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(
      map((params) => demoReturnDestination(params.get('returnTo'), this.router)),
    ),
  );
  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
  });
  protected readonly notice = signal(false);
  protected readonly pending = signal(false);
  private readonly submitted = signal(false);
  constructor() {
    this.form.controls.email.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => {
      const normalized = value.trim();
      if (value !== normalized) this.form.controls.email.setValue(normalized, { emitEvent: false });
      this.notice.set(false);
    });
  }
  protected errorForEmail(): string {
    const email = this.form.controls.email;
    if (!email.touched && !this.submitted()) return '';
    if (email.hasError('required')) return 'Escribe tu correo electrónico.';
    if (email.hasError('email')) return 'Escribe un correo electrónico válido.';
    if (email.hasError('maxlength')) return 'El correo electrónico admite hasta 254 caracteres.';
    return '';
  }
  protected async submit(): Promise<void> {
    if (this.pending()) return;
    const email = this.form.controls.email;
    email.setValue(email.value.trim(), { emitEvent: false });
    this.submitted.set(true);
    email.markAsTouched();
    if (this.form.invalid) {
      this.notice.set(false);
      afterNextRender(
        () =>
          this.element.nativeElement.querySelector<HTMLInputElement>('#recovery-email')?.focus(),
        { injector: this.injector },
      );
      return;
    }
    if (this.auth.real) {
      this.notice.set(false);
      this.pending.set(true);
      this.authError.set('');
      try {
        await this.auth.recover(email.value);
        this.notice.set(true);
      } catch {
        this.authError.set('No se pudo procesar la solicitud. Inténtalo nuevamente más tarde.');
      } finally {
        this.pending.set(false);
      }
      return;
    }
    this.showAvailability();
  }
  /** Solo informa disponibilidad; la futura solicitud real requerirá otra integración. */
  private showAvailability(): void {
    this.pending.set(true);
    this.notice.set(true);
    afterNextRender(
      () => {
        this.element.nativeElement.querySelector<HTMLElement>('#recovery-notice')?.focus();
        this.pending.set(false);
      },
      { injector: this.injector },
    );
  }
}
