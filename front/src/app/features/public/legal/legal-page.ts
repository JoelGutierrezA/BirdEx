import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SkipToContent } from '../../../shared/directives/skip-to-content';
import { demoReturnDestination } from '../../../shared/session/demo-session.guards';
import { PRIVACY, TERMS } from './legal-documents';
@Component({
  selector: 'app-legal-page',
  imports: [RouterLink, SkipToContent],
  templateUrl: './legal-page.html',
  styleUrl: './legal-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly data = toSignal(this.route.data, { initialValue: this.route.snapshot.data });
  private readonly query = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  protected readonly privacy = computed(() => this.data()['legalDocument'] === 'privacy');
  protected readonly document = computed(() => (this.privacy() ? PRIVACY : TERMS));
  protected readonly returnDestination = computed(() =>
    demoReturnDestination(this.query().get('returnTo'), this.router),
  );
}
