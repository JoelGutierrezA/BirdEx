import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { ExplorationService } from '../../../map/services/exploration.service';
import {
  CHILE_CAMERA,
  ExplorationLocation,
  LOCATION_KIND_LABELS,
  MapFocus,
} from '../../../map/models/exploration';
import { MapCanvas } from '../../../map/components/map-canvas/map-canvas';
import { CHILE_REGIONS } from '../../../../../shared/catalog/data/geography.mock';
import { normalizeSearch } from '../../../../../shared/catalog/services/catalog-filter';
@Component({
  selector: 'app-admin-locations',
  imports: [FormsModule, MapCanvas],
  templateUrl: './admin-locations.html',
  styles: `
    .future-actions {
      margin-bottom: 1.25rem;
    }
    .map-view {
      height: 440px;
      margin-bottom: 1.5rem;
      scroll-margin-top: 6rem;
      border: 1px solid var(--color-border);
      border-radius: 12px;
      overflow: hidden;
    }
    .selected {
      margin: 1rem 0;
      color: var(--color-text-secondary);
    }
    @media (max-width: 500px) {
      .map-view {
        height: 360px;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLocations {
  protected readonly locations = toSignal(inject(ExplorationService).getLocations(), {
    initialValue: [],
  });
  protected readonly regions = CHILE_REGIONS;
  protected readonly kinds = Object.entries(LOCATION_KIND_LABELS);
  protected readonly kindLabels = LOCATION_KIND_LABELS;
  protected readonly initialCamera = CHILE_CAMERA;
  protected query = '';
  protected region = '';
  protected kind = '';
  protected readonly selected = signal<ExplorationLocation | null>(null);
  protected readonly focusRequest = signal<MapFocus | null>(null);
  private request = 0;
  private readonly map = viewChild.required<ElementRef<HTMLElement>>('mapView');
  protected filtered(): readonly ExplorationLocation[] {
    const query = normalizeSearch(this.query);
    return this.locations().filter(
      (location) =>
        (!query || normalizeSearch(location.name).includes(query)) &&
        (!this.region || location.regionId === this.region) &&
        (!this.kind || location.kind === this.kind),
    );
  }
  protected regionName(id: string): string {
    return this.regions.find((region) => region.id === id)?.shortName ?? id;
  }
  protected select(location: ExplorationLocation): void {
    this.selected.set(location);
    this.focusRequest.set({
      center: location.center,
      zoom: location.zoom,
      requestId: ++this.request,
    });
    this.map().nativeElement.scrollIntoView({ block: 'start' });
  }
  protected selectById(id: string): void {
    const location = this.locations().find((location) => location.id === id);
    if (location) this.select(location);
  }
}
