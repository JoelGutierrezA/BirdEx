import { AuthService } from '../../../shared/auth/auth.service';
import { ReactiveFormsModule, NonNullableFormBuilder, Validators } from '@angular/forms';
import { signal } from '@angular/core';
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
  imports: [
    ReactiveFormsModule,
    RouterLink,
    CollectionProgress,
    StorageNotice,
    SightingStorageNotice,
    Icon,
  ],
  templateUrl: './profile-page.html',
  styleUrl: './profile-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePage {
  protected readonly auth = inject(AuthService);
  protected readonly saving = signal(false);
  protected readonly message = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    publicName: [
      this.auth.identity()?.profile?.publicName ?? '',
      [Validators.required, Validators.maxLength(100)],
    ],
    bio: [this.auth.identity()?.profile?.bio ?? '', [Validators.maxLength(1000)]],
    visibility: [this.auth.identity()?.profile?.visibility ?? 'private'],
  });
  protected async save() {
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    try {
      const v = this.form.getRawValue();
      await this.auth.saveProfile({
        publicName: v.publicName,
        bio: v.bio || null,
        visibility: v.visibility,
      });
      this.message.set('Perfil guardado.');
    } catch (error) {
      this.message.set(error instanceof Error ? error.message : 'No se pudo guardar el perfil.');
    } finally {
      this.saving.set(false);
    }
  }

  protected readonly preferences = inject(PreferencesService);
  protected readonly name = DEMO_OBSERVER_NAME;
  protected readonly collection = inject(CollectionService);
  protected readonly sightings = inject(SightingsService);
  protected readonly lists = computed(() =>
    this.collection.collections().filter((collection) => collection.kind === 'custom'),
  );
}
