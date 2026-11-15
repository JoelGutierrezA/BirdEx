import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CollectionService } from '../../features/collection/services/collection.service';
import { CollectionSummary } from '../../features/collection/components/collection-summary/collection-summary';
import { StorageNotice } from '../../features/collection/components/storage-notice/storage-notice';
import { SightingsService } from '../../features/sightings/services/sightings.service';
import { SightingCard } from '../../features/sightings/components/sighting-card/sighting-card';
import { SightingStorageNotice } from '../../features/sightings/components/storage-notice/sighting-storage-notice';
import { DeleteSighting } from '../../features/sightings/components/delete-sighting/delete-sighting';
import { PersonalSighting } from '../../features/sightings/models/sighting';
import { Icon } from '../../shared/components/icon/icon';
@Component({
  selector: 'app-home-page',
  imports: [
    RouterLink,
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
  protected readonly collection = inject(CollectionService);
  protected readonly sightings = inject(SightingsService);
  protected readonly recent = computed(() =>
    [...this.sightings.records()]
      .sort((a, b) => b.observedOn.localeCompare(a.observedOn) || a.id.localeCompare(b.id))
      .slice(0, 3),
  );
  protected readonly deleting = signal<PersonalSighting | null>(null);
}
