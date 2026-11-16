import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MapCanvas } from '../../../map/components/map-canvas/map-canvas';
import { CommunityFeedSighting } from '../../models/community';
import { validCoordinates } from '../../../sightings/models/sighting-validation';
@Component({
  selector: 'app-public-sighting-map',
  imports: [MapCanvas],
  template: `
    @if (point(); as point) {
      <p class="location-note">
        Ubicación pública aproximada. El marcador representa un área de 0,1°, no el punto exacto del
        encuentro. Datos de demostración.
      </p>
      <div class="map-frame">
        <app-map-canvas
          [initialCamera]="camera()"
          [focusRequest]="focus()"
          [selectedPoint]="point"
          mapLabel="Ubicación pública aproximada del avistamiento seleccionado"
          fallbackMessage="Puedes consultar la ubicación pública y los datos del encuentro en el listado, aunque el mapa no esté disponible."
        />
      </div>
    } @else {
      <div class="map-info" role="status">
        <strong>{{
          record() ? 'Ubicación protegida' : 'Sin ubicación pública seleccionada'
        }}</strong>
        <p>
          {{
            record()
              ? 'Este registro no ofrece una ubicación pública representable. No mostramos un marcador ni reutilizamos la ubicación del registro anterior.'
              : 'Selecciona un avistamiento con ubicación pública para verlo en el mapa. Si todos están protegidos, puedes consultar sus datos en el listado.'
          }}
        </p>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .map-frame {
      height: 400px;
      overflow: hidden;
      border: 1px solid var(--color-border);
      border-radius: 12px;
    }
    .location-note {
      margin-top: 0;
      color: var(--color-text-secondary);
      font-size: var(--font-size-secondary);
    }
    .map-info {
      padding: 1.5rem;
      border: 1px dashed var(--color-border);
      border-radius: 12px;
      background: var(--color-surface);
    }
    @media (max-width: 700px) {
      .map-frame {
        height: 340px;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicSightingMap {
  readonly record = input<CommunityFeedSighting | null>(null);
  protected readonly point = computed<readonly [number, number] | null>(() => {
    const location = this.record()?.location;
    return location && validCoordinates(location.latitude, location.longitude)
      ? [location.longitude, location.latitude]
      : null;
  });
  protected readonly camera = computed(() => ({
    center: this.point() ?? ([-71.2, -35.5] as const),
    zoom: 8,
  }));
  protected readonly focus = computed(() => ({ ...this.camera(), requestId: 0 }));
}
