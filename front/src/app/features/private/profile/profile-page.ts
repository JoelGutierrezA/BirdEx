import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DEMO_OBSERVER_NAME } from '../../../shared/session/demo-session.service';
import { CollectionService } from '../collection/services/collection.service';
import { CollectionProgress } from '../collection/components/collection-progress/collection-progress';
import { StorageNotice } from '../collection/components/storage-notice/storage-notice';
import { SightingsService } from '../sightings/services/sightings.service';
import { SightingStorageNotice } from '../sightings/components/storage-notice/sighting-storage-notice';
import { PreferencesService } from '../settings/services/preferences.service';
import { Icon } from '../../../shared/components/icon/icon';
@Component({
  selector: 'app-profile-page',
  imports: [RouterLink, CollectionProgress, StorageNotice, SightingStorageNotice, Icon],
  templateUrl: './profile-page.html',
  styleUrl: './profile-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePage {
  protected readonly preferences = inject(PreferencesService);
  protected readonly name = DEMO_OBSERVER_NAME;
  protected readonly collection = inject(CollectionService);
  protected readonly sightings = inject(SightingsService);
  protected readonly lists = computed(() =>
    this.collection.collections().filter((collection) => collection.kind === 'custom'),
  );
}
