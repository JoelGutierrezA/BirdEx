import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DEMO_OBSERVER_NAME } from '../../features/session/demo-session.service';
import { CollectionService } from '../../features/collection/services/collection.service';
import { CollectionProgress } from '../../features/collection/components/collection-progress/collection-progress';
import { StorageNotice } from '../../features/collection/components/storage-notice/storage-notice';
import { SightingsService } from '../../features/sightings/services/sightings.service';
import { SightingStorageNotice } from '../../features/sightings/components/storage-notice/sighting-storage-notice';
import { Icon } from '../../shared/components/icon/icon';
@Component({
  selector: 'app-profile-page',
  imports: [RouterLink, CollectionProgress, StorageNotice, SightingStorageNotice, Icon],
  templateUrl: './profile-page.html',
  styleUrl: './profile-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePage {
  protected readonly name = DEMO_OBSERVER_NAME;
  protected readonly collection = inject(CollectionService);
  protected readonly sightings = inject(SightingsService);
  protected readonly lists = computed(() =>
    this.collection.collections().filter((collection) => collection.kind === 'custom'),
  );
}
