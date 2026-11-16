import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { CommunityFeed, CommunityFeedSighting } from '../../models/community';
import { CommunityService } from '../../services/community.service';
import { CommunitySightingRow } from '../community-sighting-row/community-sighting-row';
import { CommunitySightingDetail } from '../community-sighting-detail/community-sighting-detail';
import { PublicSightingMap } from '../public-sighting-map/public-sighting-map';

@Component({
  selector: 'app-community-latest',
  imports: [RouterLink, CommunitySightingRow, CommunitySightingDetail, PublicSightingMap],
  templateUrl: './community-latest.html',
  styleUrl: './community-latest.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommunityLatest {
  /** Mantiene el acceso contextual al explorador existente. */
  readonly explorerAvailable = input(false);
  protected readonly explorerRoute = '/comunidad/avistamientos';
  protected readonly feed = toSignal(inject(CommunityService).latestSightings(), {
    initialValue: { state: 'loading' } as CommunityFeed,
  });
  private readonly requested = signal<string | null>(null);
  private readonly detailKey = signal<string | null>(null);
  protected readonly opener = signal<HTMLElement | null>(null);
  protected readonly records = computed(() => {
    const feed = this.feed();
    return feed.state === 'ready' ? feed.sightings : [];
  });
  protected readonly selected = computed(
    () =>
      this.records().find((record) => this.key(record) === this.requested()) ??
      this.records().find((record) => !!record.location) ??
      null,
  );
  protected readonly detailRecord = computed(
    () => this.records().find((record) => this.key(record) === this.detailKey()) ?? null,
  );
  protected key(record: CommunityFeedSighting): string {
    return record.observer.id + ':' + record.id;
  }
  protected select(record: CommunityFeedSighting): void {
    this.requested.set(this.key(record));
  }
  protected openDetail(record: CommunityFeedSighting, trigger: HTMLElement): void {
    this.opener.set(trigger);
    this.detailKey.set(this.key(record));
  }
  protected closeDetail(): void {
    this.detailKey.set(null);
  }
}
