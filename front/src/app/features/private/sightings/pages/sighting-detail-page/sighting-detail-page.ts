import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icon } from '../../../../../shared/components/icon/icon';
import { MapCanvas } from '../../../map/components/map-canvas/map-canvas';
import { Coordinates } from '../../../map/models/exploration';
import { DeleteSighting } from '../../components/delete-sighting/delete-sighting';
import { SightingPhoto } from '../../components/sighting-photo/sighting-photo';
import { SightingStorageNotice } from '../../components/storage-notice/sighting-storage-notice';
import { observationDateLabel } from '../../models/sighting-validation';
import { SightingsService } from '../../services/sightings.service';

@Component({
  selector: 'app-sighting-detail-page',
  imports: [RouterLink, Icon, MapCanvas, DeleteSighting, SightingPhoto, SightingStorageNotice],
  templateUrl: './sighting-detail-page.html',
  styleUrl: './sighting-detail-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SightingDetailPage {
  protected readonly sightings = inject(SightingsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  protected readonly record = computed(() =>
    this.sightings.records().find((record) => record.id === this.params().get('id')),
  );
  protected readonly point = computed<Coordinates | null>(() => {
    const location = this.record()?.location;
    return location ? [location.longitude, location.latitude] : null;
  });
  protected readonly deleting = signal(false);
  protected readonly dateLabel = observationDateLabel;
  protected deleted(): void {
    this.deleting.set(false);
    void this.router.navigate(['/mis-avistamientos'], { replaceUrl: true });
  }
}
