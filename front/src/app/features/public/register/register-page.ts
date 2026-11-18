import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, NavigationStart, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { RegistrationDraftService } from './registration-draft.service';
import { CatalogService } from '../../../shared/catalog/services/catalog.service';
import { Icon } from '../../../shared/components/icon/icon';
import { BirdImage } from '../../../shared/components/bird-image/bird-image';
import { PhotoCredit } from '../../../shared/components/photo-credit/photo-credit';
import { SkipToContent } from '../../../shared/directives/skip-to-content';
import { demoReturnDestination } from '../../../shared/session/demo-session.guards';

type RegistrationField = 'username' | 'email' | 'password' | 'confirmation' | 'terms' | 'privacy';

function passwordsMatch(control: AbstractControl) {
  const password = control.get('password')?.value;
  const confirmation = control.get('confirmation')?.value;
  return password && confirmation && password !== confirmation ? { passwordMismatch: true } : null;
}

@Component({
  selector: 'app-register-page',
  imports: [ReactiveFormsModule, RouterLink, SkipToContent, BirdImage, PhotoCredit, Icon],
  templateUrl: './register-page.html',
  styleUrl: './register-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegisterPage {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly draft = inject(RegistrationDraftService);
  private readonly router = inject(Router);
  protected readonly returnDestination = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(
      map((params) => demoReturnDestination(params.get('returnTo'), this.router)),
    ),
  );
  private readonly birds = toSignal(inject(CatalogService).search(), { initialValue: [] });
  protected readonly featured = computed(
    () => this.birds().find((bird) => bird.id === 'chucao') ?? this.birds()[0],
  );
  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      username: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(80)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmation: ['', Validators.required],
      terms: [false, Validators.requiredTrue],
      privacy: [false, Validators.requiredTrue],
    },
    { validators: passwordsMatch },
  );
  protected readonly showPassword = signal(false);
  protected readonly showConfirmation = signal(false);
  protected readonly notice = signal(false);
  private readonly submitted = signal(false);

  constructor() {
    const draft = this.draft.consume();
    if (draft) this.form.patchValue(draft, { emitEvent: false });
    this.router.events
      .pipe(
        filter(
          (event): event is NavigationStart =>
            event instanceof NavigationStart &&
            /^\/(terminos-y-condiciones|politica-de-privacidad)(?:[?#]|$)/.test(event.url),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(() =>
        this.draft.save({
          username: this.form.controls.username.value,
          email: this.form.controls.email.value,
        }),
      );
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.notice.set(false));
    inject(DestroyRef).onDestroy(() => this.clearPasswords());
  }

  protected errorFor(field: RegistrationField): string {
    const control = this.form.controls[field];
    if (!control.touched && !this.submitted()) return '';
    if (control.hasError('required')) {
      return {
        username: 'Escribe tu nombre de usuario.',
        email: 'Escribe tu correo electrónico.',
        password: 'Escribe una contraseña.',
        confirmation: 'Confirma la contraseña.',
        terms:
          'Debes leer y aceptar los Términos y Condiciones para continuar con la demostración.',
        privacy: 'Debes confirmar que leíste y tomaste conocimiento de la Política de Privacidad.',
      }[field];
    }
    if (control.hasError('pattern')) return 'El nombre de usuario no puede contener solo espacios.';
    if (control.hasError('maxlength'))
      return field === 'username'
        ? 'El nombre de usuario admite hasta 80 caracteres.'
        : 'El correo electrónico admite hasta 254 caracteres.';
    if (control.hasError('email')) return 'Escribe un correo electrónico válido.';
    if (control.hasError('minlength')) return 'La contraseña debe tener al menos 8 caracteres.';
    if (field === 'confirmation' && this.form.hasError('passwordMismatch'))
      return 'Las contraseñas no coinciden.';
    return '';
  }

  protected submit(): void {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      afterNextRender(
        () =>
          this.element.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
        { injector: this.injector },
      );
      return;
    }
    // La validación es exclusivamente local. No hay servicio de cuentas ni almacenamiento.
    this.clearPasswords();
    this.submitted.set(false);
    this.showPassword.set(false);
    this.showConfirmation.set(false);
    this.notice.set(true);
    afterNextRender(
      () => {
        this.element.nativeElement.querySelector<HTMLElement>('#registration-notice')?.focus();
        // El cambio de foco puede marcar como tocado el campo que acaba de vaciarse.
        this.form.controls.password.markAsUntouched();
        this.form.controls.confirmation.markAsUntouched();
      },
      { injector: this.injector },
    );
  }

  private clearPasswords(): void {
    this.form.controls.password.reset('', { emitEvent: false });
    this.form.controls.confirmation.reset('', { emitEvent: false });
  }
}
