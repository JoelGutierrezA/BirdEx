import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { startWith, switchMap } from 'rxjs';
import { CommunityService } from '../../services/community.service';
import { CommunityFeed, CommunityFeedSighting } from '../../models/community';
import { CommunitySightingCard } from '../community-sighting-card/community-sighting-card';
import { PublicSightingMap } from '../public-sighting-map/public-sighting-map';
export const sightingSelectionKey = (record: CommunityFeedSighting) =>
  record.bird.id + ':' + record.observer.id + ':' + record.id;
@Component({
  selector: 'app-species-sightings',
  imports: [RouterLink, CommunitySightingCard, PublicSightingMap],
  templateUrl: './species-sightings.html',
  styleUrl: './species-sightings.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SpeciesSightings {
  readonly speciesId = input.required<string>();
  private readonly community = inject(CommunityService);
  protected readonly feed = toSignal(
    toObservable(this.speciesId).pipe(
      switchMap((id) =>
        this.community.speciesSightings(id).pipe(startWith({ state: 'loading' } as CommunityFeed)),
      ),
    ),
    { initialValue: { state: 'loading' } as CommunityFeed },
  );
  private readonly requested = signal<string | null>(null);
  protected readonly selected = computed(() => {
    const feed = this.feed();
    if (feed.state !== 'ready') return null;
    return (
      feed.sightings.find((record) => sightingSelectionKey(record) === this.requested()) ??
      feed.sightings.find((record) => !!record.location) ??
      null
    );
  });
  constructor() {
    effect(() => {
      this.speciesId();
      this.requested.set(null);
    });
  }
  protected readonly key = sightingSelectionKey;
  protected select(record: CommunityFeedSighting): void {
    this.requested.set(sightingSelectionKey(record));
  }
}
