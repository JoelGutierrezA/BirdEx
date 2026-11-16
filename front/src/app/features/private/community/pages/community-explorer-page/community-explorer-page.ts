import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CatalogService } from '../../../../../shared/catalog/services/catalog.service';
import { CHILE_REGIONS } from '../../../../../shared/catalog/data/geography.mock';
import { CommunityService } from '../../services/community.service';
import { CommunitySightingDetail } from '../../components/community-sighting-detail/community-sighting-detail';
import { CommunityFeedSighting } from '../../models/community';
import { CommunitySightingCard } from '../../components/community-sighting-card/community-sighting-card';
import {
  CommunityFilters,
  EMPTY_COMMUNITY_FILTERS,
  ExplorerData,
  selectCommunityPage,
} from '../../models/community-explorer';
@Component({
  selector: 'app-community-explorer-page',
  imports: [FormsModule, RouterLink, CommunitySightingCard, CommunitySightingDetail],
  templateUrl: './community-explorer-page.html',
  styleUrl: './community-explorer-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommunityExplorerPage {
  protected readonly data = toSignal(inject(CommunityService).explorerData(), {
    initialValue: { state: 'loading' } as ExplorerData,
  });
  protected readonly filters = signal<CommunityFilters>({ ...EMPTY_COMMUNITY_FILTERS });
  protected readonly page = signal(1);
  protected readonly regions = CHILE_REGIONS;
  protected readonly records = computed(() => {
    const data = this.data();
    return data.state === 'ready' ? data.sightings : [];
  });
  private readonly detailKey = signal<string | null>(null);
  protected readonly opener = signal<HTMLElement | null>(null);
  protected readonly detailRecord = computed(
    () => this.records().find((record) => this.recordKey(record) === this.detailKey()) ?? null,
  );
  private recordKey(record: CommunityFeedSighting): string {
    return record.observer.id + ':' + record.id;
  }
  protected openDetail(record: CommunityFeedSighting, trigger: HTMLElement): void {
    this.opener.set(trigger);
    this.detailKey.set(this.recordKey(record));
  }
  protected closeDetail(): void {
    this.detailKey.set(null);
  }
  private readonly availableBirds = toSignal(inject(CatalogService).search(), { initialValue: [] });
  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap);
  private lastQuery?: string;
  private lastQueryValid?: boolean;
  constructor() {
    effect(() => {
      const id = this.query()?.get('especie') ?? '';
      const valid = this.availableBirds().some((bird) => bird.id === id);
      if (id !== this.lastQuery || valid !== this.lastQueryValid) {
        untracked(() => this.update({ speciesId: valid ? id : '' }));
        this.lastQuery = id;
        this.lastQueryValid = valid;
      }
    });
  }
  protected readonly species = computed(() =>
    [...this.availableBirds()].sort((a, b) => a.commonName.localeCompare(b.commonName, 'es')),
  );
  protected readonly results = computed(() =>
    selectCommunityPage(this.records(), this.filters(), this.page()),
  );
  protected readonly invalidDates = computed(
    () => !!this.filters().from && !!this.filters().to && this.filters().from > this.filters().to,
  );
  protected update(change: Partial<CommunityFilters>): void {
    this.filters.update((filters) => ({ ...filters, ...change }));
    this.page.set(1);
  }
  protected clear(): void {
    this.filters.set({ ...EMPTY_COMMUNITY_FILTERS });
    this.page.set(1);
  }
  protected changePage(delta: number): void {
    this.page.set(Math.max(1, Math.min(this.results().pages, this.results().page + delta)));
  }
}
