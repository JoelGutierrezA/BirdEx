import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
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
import { demoAccessAllowed } from '../../../shared/session/demo-access';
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
  protected readonly session = inject(DemoSessionService);
  protected readonly demoEnabled = demoAccessAllowed(this.environment);
  protected readonly adminDemoEnabled = this.demoEnabled;
  protected readonly adminDemoLabel = 'Ver administración (demo)';
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly returnDestination = toSignal(
    this.route.queryParamMap.pipe(
      map((params) => demoReturnDestination(params.get('returnTo'), this.router)),
    ),
  );
  private readonly birds = toSignal(
    inject(CatalogService)
      .search()
      .pipe(catchError(() => of([]))),
    { initialValue: [] },
  );
  protected readonly featured = computed(() =>
    this.birds().find((bird) => bird.id === 'condor-andino'),
  );
  protected readonly entering = signal(false);
  protected async signIn(event: Event): Promise<void> {
    event.preventDefault();
    if (this.entering() || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.entering.set(true);
    this.error.set('');
    try {
      await this.auth.signIn(this.form.controls.email.value, this.form.controls.password.value);
      this.form.controls.password.reset();
      await this.router.navigateByUrl(this.auth.isAdmin() ? '/admin/usuarios' : '/home', {
        replaceUrl: true,
      });
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudo iniciar sesión.');
    } finally {
      this.entering.set(false);
    }
  }
  protected async enter(event: Event, mode: 'observer' | 'admin' = 'observer'): Promise<void> {
    event.preventDefault();
    if (this.entering()) return;
    this.entering.set(true);
    this.error.set('');
    try {
      this.session.start(mode);
      const requested = demoReturnDestination(
        this.route.snapshot.queryParamMap.get('returnTo'),
        this.router,
      );
      const adminDestination = requested === '/admin' || requested?.startsWith('/admin/');
      const destination =
        requested && (mode === 'admin' ? adminDestination : !adminDestination)
          ? requested
          : mode === 'admin'
            ? '/admin/dashboard'
            : '/home';
      await this.router.navigateByUrl(destination, { replaceUrl: true });
    } catch (error) {
      this.error.set(
        error instanceof Error ? error.message : 'No se pudo iniciar la demostración.',
      );
    } finally {
      this.entering.set(false);
    }
  }
}
