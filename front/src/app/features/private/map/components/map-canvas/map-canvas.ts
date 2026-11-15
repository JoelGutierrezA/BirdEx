import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import type { Map as LibreMap, Marker, GeoJSONSource } from 'maplibre-gl';
import type { FeatureCollection, Point } from 'geojson';
import { Icon } from '../../../../../shared/components/icon/icon';
import { Coordinates, ExplorationLocation, MapCamera, MapFocus } from '../../models/exploration';
import { MAP_LAYER_ID, MAP_SOURCE_ID, MAP_STYLE_URL } from '../../map.config';

@Component({
  selector: 'app-map-canvas',
  imports: [Icon],
  templateUrl: './map-canvas.html',
  styleUrl: './map-canvas.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapCanvas {
  readonly initialCamera = input.required<MapCamera>();
  readonly locations = input<readonly ExplorationLocation[]>([]);
  readonly selectedLocation = input<ExplorationLocation | undefined>();
  readonly focusRequest = input<MapFocus | null>(null);
  readonly userPosition = input<Coordinates | null>(null);
  readonly selectedPoint = input<Coordinates | null>(null);
  readonly pointSelection = input(false);
  readonly mapLabel = input('Mapa de exploración de Chile');
  readonly fallbackMessage = input(
    'Puedes seguir buscando ubicaciones y consultar las especies en el panel.',
  );
  readonly pointSelect = output<Coordinates>();
  readonly cameraChange = output<MapCamera>();
  readonly locationSelect = output<string>();
  protected readonly status = signal<'loading' | 'ready' | 'unsupported' | 'error'>('loading');
  private readonly container = viewChild.required<ElementRef<HTMLDivElement>>('mapContainer');
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly instance = signal<LibreMap | null>(null);
  private library?: typeof import('maplibre-gl');
  private selectedMarker?: Marker;
  private positionMarker?: Marker;
  private observer?: ResizeObserver;

  constructor() {
    afterNextRender(() => {
      if (typeof ResizeObserver !== 'undefined') {
        this.observer = new ResizeObserver(() => this.instance()?.resize());
        this.observer.observe(this.container().nativeElement);
      }
      void this.initialize();
    });
    effect(() => {
      const map = this.instance();
      const focus = this.focusRequest();
      if (map && focus) map.flyTo({ center: [...focus.center], zoom: focus.zoom, duration: 650 });
    });
    effect(() => {
      const map = this.instance();
      const selected = this.selectedLocation();
      const point = this.selectedPoint();
      this.selectedMarker?.remove();
      this.selectedMarker = undefined;
      if (map && (point || selected) && this.library) {
        this.selectedMarker = new this.library.Marker({
          color: this.color(point ? '--color-info-text' : '--color-primary'),
        })
          .setLngLat([...(point ?? selected!.center)])
          .addTo(map);
        this.selectedMarker.getElement().setAttribute('role', 'img');
        this.selectedMarker
          .getElement()
          .setAttribute('aria-label', point ? 'Punto seleccionado' : selected!.name);
      }
    });
    effect(() => {
      const map = this.instance();
      const position = this.userPosition();
      this.positionMarker?.remove();
      this.positionMarker = undefined;
      if (map && position && this.library) {
        const element = this.document.createElement('span');
        element.className = 'birdex-user-position';
        element.setAttribute('role', 'img');
        element.setAttribute('aria-label', 'Tu ubicación actual');
        this.positionMarker = new this.library.Marker({ element })
          .setLngLat([...position])
          .addTo(map);
      }
    });
    effect(() => {
      const map = this.instance();
      const locations = this.locations();
      if (!map || this.status() !== 'ready') return;
      const data: FeatureCollection<Point> = {
        type: 'FeatureCollection',
        features: locations.map((location) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [...location.center] },
          properties: { id: location.id },
        })),
      };
      const source = map.getSource<GeoJSONSource>(MAP_SOURCE_ID);
      if (source) source.setData(data);
      else {
        map.addSource(MAP_SOURCE_ID, { type: 'geojson', data });
        map.addLayer({
          id: MAP_LAYER_ID,
          type: 'circle',
          source: MAP_SOURCE_ID,
          paint: {
            'circle-radius': 5,
            'circle-color': this.color('--color-primary'),
            'circle-stroke-width': 2,
            'circle-stroke-color': this.color('--color-surface'),
          },
        });
      }
    });
    this.destroyRef.onDestroy(() => {
      this.observer?.disconnect();
      this.removeMap();
    });
  }

  protected retry(): void {
    this.removeMap();
    void this.initialize();
  }

  private color(token: string): string {
    return getComputedStyle(this.container().nativeElement).getPropertyValue(token).trim();
  }

  private removeMap(): void {
    this.selectedMarker?.remove();
    this.positionMarker?.remove();
    this.instance()?.remove();
    this.instance.set(null);
  }

  private async initialize(): Promise<void> {
    if (typeof WebGL2RenderingContext === 'undefined') {
      this.status.set('unsupported');
      return;
    }
    const probe = this.document.createElement('canvas').getContext('webgl2');
    if (!probe) {
      this.status.set('unsupported');
      return;
    }
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    this.status.set('loading');
    try {
      this.library = await import('maplibre-gl');
      if (this.destroyRef.destroyed) return;
      const worker = new URL(
        `assets/maplibre/maplibre-gl-worker.mjs?v=${this.library.getVersion()}`,
        this.document.baseURI,
      );
      this.library.setWorkerUrl(worker.href);
      const camera = this.initialCamera();
      const map = new this.library.Map({
        container: this.container().nativeElement,
        style: MAP_STYLE_URL,
        center: [...camera.center],
        zoom: camera.zoom,
        maxZoom: 18,
        dragRotate: false,
        touchPitch: false,
        cooperativeGestures: true,
        locale: {
          'NavigationControl.ZoomIn': 'Acercar',
          'NavigationControl.ZoomOut': 'Alejar',
          'AttributionControl.ToggleAttribution': 'Mostrar atribución del mapa',
          'CooperativeGesturesHandler.WindowsHelpText': 'Usa Ctrl y la rueda para acercar el mapa',
          'CooperativeGesturesHandler.MacHelpText': 'Usa ⌘ y la rueda para acercar el mapa',
          'CooperativeGesturesHandler.MobileHelpText': 'Usa dos dedos para mover el mapa',
        },
      });
      map.on('error', () => {
        if (!this.destroyRef.destroyed) this.status.set('error');
      });
      map.on('load', () => {
        if (!this.destroyRef.destroyed) this.status.set('ready');
      });
      map.on('moveend', (event) => {
        if (!event.originalEvent) return;
        const center = map.getCenter();
        this.cameraChange.emit({ center: [center.lng, center.lat], zoom: map.getZoom() });
      });
      map.on('click', (event) => {
        if (this.pointSelection()) {
          const longitude = ((((event.lngLat.lng + 180) % 360) + 360) % 360) - 180;
          this.pointSelect.emit([longitude, event.lngLat.lat]);
        }
      });
      map.on('click', MAP_LAYER_ID, (event) => {
        const id = event.features?.[0]?.properties?.['id'];
        if (typeof id === 'string') this.locationSelect.emit(id);
      });
      map.on('mouseenter', MAP_LAYER_ID, () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', MAP_LAYER_ID, () => {
        map.getCanvas().style.cursor = '';
      });
      map.addControl(new this.library.NavigationControl({ showCompass: false }), 'top-right');
      map.addControl(new this.library.ScaleControl({ unit: 'metric' }), 'bottom-left');
      map
        .getCanvas()
        .setAttribute(
          'aria-label',
          'Mapa interactivo. Usa las flechas para desplazarte y las teclas + y − para cambiar el zoom.',
        );
      this.instance.set(map);
    } catch {
      if (!this.destroyRef.destroyed) this.status.set('error');
    }
  }
}
