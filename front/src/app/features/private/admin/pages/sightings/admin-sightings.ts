import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { AdminDemoService } from '../../services/admin-demo.service';
import { REVIEW_LABELS, ReviewStatus } from '../../models/admin-demo';
import { CatalogService } from '../../../../../shared/catalog/services/catalog.service';
import { ExplorationService } from '../../../map/services/exploration.service';
import { observationDateLabel } from '../../../sightings/models/sighting-validation';
import { BirdImage } from '../../../../../shared/components/bird-image/bird-image';
import { PhotoCredit } from '../../../../../shared/components/photo-credit/photo-credit';
@Component({
  selector: 'app-admin-sightings',
  imports: [BirdImage, PhotoCredit, FormsModule],
  templateUrl: './admin-sightings.html',
  styles: `
    .reference-photo {
      width: 100%;
      max-width: 140px;
      height: 90px;
      border-radius: 7px;
      overflow: hidden;
    }
    .review-select {
      font-size: var(--font-size-secondary);
      padding: 0.5rem;
    }
    figcaption {
      font-size: var(--font-size-label);
    }
    figure {
      margin: 0;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminSightings {
  protected readonly demo = inject(AdminDemoService);
  private readonly birds = toSignal(inject(CatalogService).allBirds(), { initialValue: [] });
  private readonly locations = toSignal(inject(ExplorationService).getLocations(), {
    initialValue: [],
  });
  protected readonly date = observationDateLabel;
  protected readonly statuses = Object.entries(REVIEW_LABELS);
  protected readonly notice = signal('');
  protected readonly error = signal('');
  protected birdName(id: string): string {
    return this.birds().find((bird) => bird.id === id)?.commonName ?? id;
  }
  protected locationName(id: string): string {
    return this.locations().find((location) => location.id === id)?.name ?? id;
  }
  protected photo(id: string | null) {
    return id ? this.demo.photoReference(id) : null;
  }
  protected review(id: string, status: string): void {
    this.error.set('');
    try {
      this.demo.review(id, status as ReviewStatus);
      this.notice.set(
        'Revisión simulada actualizada. No se publicó ni modificó ningún avistamiento personal.',
      );
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'No pudimos simular esta revisión.');
    }
  }
}
