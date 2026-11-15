import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PersonalSighting } from '../../models/sighting';
import { SightingsService } from '../../services/sightings.service';
import { Icon } from '../../../../../shared/components/icon/icon';
import { SightingCard } from '../../components/sighting-card/sighting-card';
import { DeleteSighting } from '../../components/delete-sighting/delete-sighting';
import { SightingStorageNotice } from '../../components/storage-notice/sighting-storage-notice';

@Component({
  selector: 'app-sightings-history-page',
  imports: [FormsModule, RouterLink, Icon, SightingCard, DeleteSighting, SightingStorageNotice],
  templateUrl: './sightings-history-page.html',
  styleUrl: './sightings-history-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SightingsHistoryPage {
  protected readonly sightings = inject(SightingsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly query = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  protected readonly species = computed(() => {
    const id = this.query().get('species') ?? '';
    return this.sightings.birds().some((bird) => bird.id === id) ||
      this.sightings.records().some((record) => record.birdId === id)
      ? id
      : '';
  });
  protected readonly photo = computed(() =>
    ['with', 'without'].includes(this.query().get('photo') ?? '')
      ? this.query().get('photo')!
      : 'all',
  );
  protected readonly location = computed(() =>
    ['with', 'without'].includes(this.query().get('location') ?? '')
      ? this.query().get('location')!
      : 'all',
  );
  protected readonly order = computed(() =>
    this.query().get('order') === 'oldest' ? 'oldest' : 'newest',
  );
  protected readonly filtered = computed(() =>
    this.sightings
      .records()
      .filter(
        (record) =>
          (!this.species() || record.birdId === this.species()) &&
          (this.photo() === 'all' || Boolean(record.photoId) === (this.photo() === 'with')) &&
          (this.location() === 'all' || Boolean(record.location) === (this.location() === 'with')),
      )
      .sort(
        (a, b) =>
          (this.order() === 'oldest'
            ? a.observedOn.localeCompare(b.observedOn)
            : b.observedOn.localeCompare(a.observedOn)) || a.id.localeCompare(b.id),
      ),
  );
  protected readonly unknownSpecies = computed(() =>
    [...new Set(this.sightings.records().map((record) => record.birdId))].filter(
      (id) => !this.sightings.birds().some((bird) => bird.id === id),
    ),
  );
  protected readonly deleting = signal<PersonalSighting | null>(null);
  protected readonly message = signal('');
  protected filter(key: string, value: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [key]: value === 'all' || value === 'newest' || !value ? null : value },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
  protected clearFilters(): void {
    void this.router.navigate(['/mis-avistamientos'], { replaceUrl: true });
  }
  protected deleted(): void {
    this.deleting.set(null);
    this.message.set('Avistamiento eliminado.');
  }
}
