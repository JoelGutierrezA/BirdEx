import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { demoReturnDestination } from '../../../shared/session/demo-session.guards';
@Component({
  selector: 'app-public-header',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './public-header.html',
  styleUrl: './public-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicHeader {
  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap);
  private readonly router = inject(Router);
  protected readonly destination = computed(() =>
    demoReturnDestination(this.query()?.get('returnTo'), this.router),
  );
}
