import { AuthService } from '../../../shared/auth/auth.service';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CollectionService } from '../collection/services/collection.service';
import { CollectionSummary } from '../collection/components/collection-summary/collection-summary';
import { StorageNotice } from '../collection/components/storage-notice/storage-notice';
import { SightingsService } from '../sightings/services/sightings.service';
import { SightingCard } from '../sightings/components/sighting-card/sighting-card';
import { SightingStorageNotice } from '../sightings/components/storage-notice/sighting-storage-notice';
import { DeleteSighting } from '../sightings/components/delete-sighting/delete-sighting';
import { PersonalSighting } from '../sightings/models/sighting';
import { CommunityLatest } from '../community/components/community-latest/community-latest';
import { Icon } from '../../../shared/components/icon/icon';
@Component({
  selector: 'app-home-page',
  imports: [
    RouterLink,
    CommunityLatest,
    CollectionSummary,
    StorageNotice,
    SightingCard,
    SightingStorageNotice,
    DeleteSighting,
    Icon,
  ],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  protected readonly auth = inject(AuthService);
  protected readonly collection = inject(CollectionService);
  protected readonly sightings = inject(SightingsService);
  protected readonly recent = computed(() =>
    [...this.sightings.records()]
      .sort((a, b) => b.observedOn.localeCompare(a.observedOn) || a.id.localeCompare(b.id))
      .slice(0, 3),
  );
  protected readonly deleting = signal<PersonalSighting | null>(null);
}
