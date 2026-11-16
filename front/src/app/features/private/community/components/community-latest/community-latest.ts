import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { CommunityFeed } from '../../models/community';
import { CommunityService } from '../../services/community.service';
import { CommunitySightingCard } from '../community-sighting-card/community-sighting-card';

@Component({
  selector: 'app-community-latest',
  imports: [RouterLink, CommunitySightingCard],
  templateUrl: './community-latest.html',
  styleUrl: './community-latest.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommunityLatest {
  /** Activar solamente cuando se implemente la ruta del explorador en 7D. */
  readonly explorerAvailable = input(false);
  protected readonly explorerRoute = '/comunidad/avistamientos';
  protected readonly feed = toSignal(inject(CommunityService).latestSightings(), {
    initialValue: { state: 'loading' } as CommunityFeed,
  });
}
