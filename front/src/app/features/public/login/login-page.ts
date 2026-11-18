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
@Component({
  selector: 'app-login-page',
  imports: [BirdImage, PhotoCredit, RouterLink, Icon, SkipToContent],
  templateUrl: './login-page.html',
  styleUrl: './login-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  private readonly environment = inject(APP_ENVIRONMENT);
  protected readonly adminDemoEnabled =
    !this.environment.production && this.environment.adminDemoEnabled;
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
  protected async enter(event: Event, mode: 'observer' | 'admin' = 'observer'): Promise<void> {
    event.preventDefault();
    if (this.entering()) return;
    this.entering.set(true);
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
    try {
      await this.router.navigateByUrl(destination, { replaceUrl: true });
    } finally {
      this.entering.set(false);
    }
  }
}
