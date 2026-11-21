import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { DemoSessionService } from '../../../shared/session/demo-session.service';
import { demoReturnDestination } from '../../../shared/session/demo-session.guards';
import { CatalogService } from '../../../shared/catalog/services/catalog.service';
import { BirdImage } from '../../../shared/components/bird-image/bird-image';
import { PhotoCredit } from '../../../shared/components/photo-credit/photo-credit';
import { Icon } from '../../../shared/components/icon/icon';
import { SkipToContent } from '../../../shared/directives/skip-to-content';
import { APP_ENVIRONMENT } from '../../../shared/config/app-environment';
import { AuthService } from '../../../shared/auth/auth.service';
import { ReactiveFormsModule, NonNullableFormBuilder, Validators } from '@angular/forms';
import {
  demoAccessAllowed,
  publishedDemoUsersPreviewAllowed,
} from '../../../shared/session/demo-access';
@Component({
  selector: 'app-login-page',
  imports: [BirdImage, PhotoCredit, RouterLink, Icon, SkipToContent, ReactiveFormsModule],
  templateUrl: './login-page.html',
  styleUrl: './login-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  protected readonly auth = inject(AuthService);
  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  protected readonly error = signal('');
  private readonly environment = inject(APP_ENVIRONMENT);
  protected readonly adminDemoEnabled =
    !this.environment.production &&
    this.environment.mode === 'demo' &&
    this.environment.adminDemoEnabled;
  protected readonly usersDemoPreviewEnabled = publishedDemoUsersPreviewAllowed(
    this.environment,
    '/admin/usuarios',
  );
  protected readonly adminDemoLabel =
    this.environment.demoAccessEnabled === true
      ? 'Ver administración (demo)'
      : 'Acceder como administrador';
  protected readonly session = inject(DemoSessionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly returnDestination = toSignal(
    this.route.queryParamMap.pipe(
      map((params) => demoReturnDestination(params.get('returnTo'), this.router)),
    ),
  );
  private readonly birds = toSignal(inject(CatalogService).search(), { initialValue: [] });
  protected readonly featured = computed(() =>
    this.birds().find((bird) => bird.id === 'condor-andino'),
  );
  protected readonly entering = signal(false);
  protected async enter(
    event: Event,
    mode: 'observer' | 'admin' | 'preview' = 'observer',
  ): Promise<void> {
    event.preventDefault();
    if (this.entering()) return;
    this.entering.set(true);
    this.error.set('');
    if (mode === 'preview' && !this.usersDemoPreviewEnabled) {
      this.error.set('La vista de administración demo no está habilitada.');
      this.entering.set(false);
      return;
    }
    if (this.auth.real) {
      try {
        if (this.form.invalid) {
          this.form.markAllAsTouched();
          return;
        }
        await this.auth.signIn(this.form.controls.email.value, this.form.controls.password.value);
        this.form.controls.password.reset();
        await this.router.navigateByUrl(this.auth.isAdmin() ? '/admin/dashboard' : '/home', {
          replaceUrl: true,
        });
      } catch (error) {
        this.error.set(error instanceof Error ? error.message : 'No se pudo iniciar sesión.');
      } finally {
        this.entering.set(false);
      }
      return;
    }
    if (!demoAccessAllowed(this.environment)) {
      this.error.set('El acceso de demostración no está habilitado.');
      this.entering.set(false);
      return;
    }
    try {
      this.session.start(mode === 'preview' ? 'observer' : mode);
    } catch (error) {
      this.error.set(
        error instanceof Error ? error.message : 'No se pudo iniciar la demostración.',
      );
      this.entering.set(false);
      return;
    }
    const requested = demoReturnDestination(
      this.route.snapshot.queryParamMap.get('returnTo'),
      this.router,
    );
    const adminDestination = requested === '/admin' || requested?.startsWith('/admin/');
    const destination =
      mode === 'preview'
        ? requested && publishedDemoUsersPreviewAllowed(this.environment, requested)
          ? requested
          : '/admin/usuarios'
        : requested &&
            (mode === 'admin'
              ? adminDestination
              : !adminDestination || publishedDemoUsersPreviewAllowed(this.environment, requested))
          ? requested
          : mode === 'admin'
            ? '/admin/dashboard'
            : '/home';
    try {
      await this.router.navigateByUrl(destination, { replaceUrl: true });
    } finally {
      this.entering.set(false);
    }
  }
}
