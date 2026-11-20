import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SkipToContent } from '../../../shared/directives/skip-to-content';
import { demoReturnDestination } from '../../../shared/session/demo-session.guards';
import { PRIVACY, TERMS, type LegalDocument } from './legal-documents';
import { AuthService } from '../../../shared/auth/auth.service';
@Component({
  selector: 'app-legal-page',
  imports: [RouterLink, SkipToContent],
  templateUrl: './legal-page.html',
  styleUrl: './legal-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalPage {
  private readonly auth = inject(AuthService);
  private readonly published = signal<{ version: string; content: LegalDocument } | null>(null);
  protected readonly publishedVersion = computed(() => this.published()?.version);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly data = toSignal(this.route.data, { initialValue: this.route.snapshot.data });
  private readonly query = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  protected readonly privacy = computed(() => this.data()['legalDocument'] === 'privacy');
  protected readonly document = computed(
    () => this.published()?.content ?? (this.privacy() ? PRIVACY : TERMS),
  );
  constructor() {
    effect((onCleanup) => {
      const kind = this.privacy() ? 'privacy' : 'terms';
      this.published.set(null);
      if (!this.auth.real) return;
      let cancelled = false;
      onCleanup(() => (cancelled = true));
      void this.auth
        .api<{ version: string; content: LegalDocument }>(`legal/${kind}`)
        .then((doc) => {
          if (!cancelled) this.published.set(doc);
        })
        .catch(() => {
          /* Existing draft remains clearly identified; registration stays blocked. */
        });
    });
  }
  protected readonly returnDestination = computed(() =>
    demoReturnDestination(this.query().get('returnTo'), this.router),
  );
}
