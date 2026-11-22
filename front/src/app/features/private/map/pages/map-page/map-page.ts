import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, Subscription, switchMap } from 'rxjs';
import { CatalogService } from '../../../../../shared/catalog/services/catalog.service';
import { FormsModule } from '@angular/forms';
import { CatalogState } from '../../../../../shared/catalog/models/catalog';
import { Icon } from '../../../../../shared/components/icon/icon';
import { MapCanvas } from '../../components/map-canvas/map-canvas';
import { MapToolbar } from '../../components/map-toolbar/map-toolbar';
import { LocationSearch } from '../../components/location-search/location-search';
import { MapResults } from '../../components/map-results/map-results';
import { ExplorationService } from '../../services/exploration.service';
import { ExplorationStateService } from '../../services/exploration-state.service';
import { GeolocationService, LocationError } from '../../services/geolocation.service';
import { PreferencesService } from '../../../settings/services/preferences.service';
import {
  CHILE_CAMERA,
  Coordinates,
  ExplorationFilters,
  ExplorationLocation,
  MapCamera,
  MapFocus,
} from '../../models/exploration';

interface LocationStatus {
  phase: 'idle' | 'requesting' | 'resolving' | 'success' | 'error';
  message: string;
}

@Component({
  selector: 'app-map-page',
  imports: [Icon, FormsModule, MapCanvas, MapToolbar, LocationSearch, MapResults],
  templateUrl: './map-page.html',
  styleUrl: './map-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapPage {
  private readonly exploration = inject(ExplorationService);
  private readonly catalog = inject(CatalogService);
  private readonly geolocation = inject(GeolocationService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly state = inject(ExplorationStateService);
  protected readonly locations = toSignal(this.exploration.getLocations(), { initialValue: [] });
  private readonly preferences = inject(PreferencesService);
  protected readonly initialCamera = this.initializeCamera();
  protected readonly options = toSignal(this.catalog.getOptions(), {
    initialValue: { countries: [], regions: [], habitats: [], families: [] },
  });
  protected readonly allBirds = toSignal(this.catalog.search().pipe(catchError(() => of([]))), {
    initialValue: [],
  });
  protected readonly selectedLocation = computed(() =>
    this.locations().find((location) => location.id === this.state.locationId()),
  );
  protected readonly selectedRegion = computed(() =>
    this.options().regions.find((region) => region.id === this.selectedLocation()?.regionId),
  );
  protected readonly position = signal<Coordinates | null>(null);
  protected readonly focusRequest = signal<MapFocus | null>(null);
  protected readonly panelExpanded = signal(true);
  protected readonly locationStatus = signal<LocationStatus>({ phase: 'idle', message: '' });
  protected readonly busyLocating = computed(() =>
    ['requesting', 'resolving'].includes(this.locationStatus().phase),
  );
  protected readonly unavailableZone = signal(false);
  private readonly criteria = computed(() => ({
    location: this.selectedLocation(),
    filters: this.state.filters(),
    unavailable: this.unavailableZone(),
  }));
  protected readonly results = toSignal(
    toObservable(this.criteria).pipe(
      switchMap(({ location, filters, unavailable }) =>
        (unavailable ? of([]) : this.exploration.getBirds(location, filters)).pipe(
          map((birds): CatalogState => ({ birds, loading: false, error: false })),
          startWith<CatalogState>({ birds: [], loading: true, error: false }),
          catchError(() => of<CatalogState>({ birds: [], loading: false, error: true })),
        ),
      ),
    ),
    { initialValue: { birds: [], loading: true, error: false } as CatalogState },
  );
  private requestId = 0;
  private locationSubscription?: Subscription;

  private initializeCamera(): MapCamera {
    const regionId = this.preferences.defaultRegionId();
    this.state.initializeDefault(
      this.locations().find(
        (location) => location.kind === 'region' && location.regionId === regionId,
      ),
    );
    return this.state.camera();
  }

  protected togglePanel(): void {
    this.panelExpanded.update((expanded) => !expanded);
  }

  protected selectLocation(location: ExplorationLocation): void {
    this.locationSubscription?.unsubscribe();
    this.position.set(null);
    this.unavailableZone.set(false);
    this.locationStatus.set({ phase: 'idle', message: '' });
    this.state.selectLocation(location);
    this.focusRequest.set({
      center: location.center,
      zoom: location.zoom,
      requestId: ++this.requestId,
    });
  }

  protected selectMapLocation(id: string): void {
    const location = this.locations().find((location) => location.id === id);
    if (location) this.selectLocation(location);
  }

  protected changeFilter(key: keyof ExplorationFilters, value: string): void {
    this.state.setFilters({
      ...this.state.filters(),
      [key]: value,
    });
  }

  protected clearFilters(): void {
    this.state.setFilters({ speciesId: '', habitatId: '' });
  }

  protected showChile(): void {
    this.locationSubscription?.unsubscribe();
    this.position.set(null);
    this.unavailableZone.set(false);
    this.locationStatus.set({ phase: 'idle', message: '' });
    this.state.reset();
    this.focusRequest.set({ ...CHILE_CAMERA, requestId: ++this.requestId });
  }

  protected rememberCamera(camera: MapCamera): void {
    // Una vista centrada en GPS nunca pasa al estado que sobrevive a la página.
    if (!this.position()) this.state.setCamera(camera);
  }

  protected locate(): void {
    this.locationSubscription?.unsubscribe();
    this.locationStatus.set({
      phase: 'requesting',
      message: 'Solicitando tu ubicación al navegador…',
    });
    this.locationSubscription = this.geolocation
      .locate()
      .pipe(
        switchMap((coordinate) => {
          this.position.set(coordinate);
          this.unavailableZone.set(true);
          this.locationStatus.set({
            phase: 'resolving',
            message: 'Buscando una región de referencia para tu ubicación…',
          });
          this.focusRequest.set({ center: coordinate, zoom: 10, requestId: ++this.requestId });
          return this.exploration.findRegionAt(coordinate);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (location) => {
          if (location) {
            this.state.selectLocation(location);
            this.unavailableZone.set(false);
            this.locationStatus.set({
              phase: 'success',
              message: `Ubicación encontrada. Región de referencia: ${location.name}.`,
            });
          } else {
            this.locationStatus.set({
              phase: 'success',
              message:
                'Ubicación encontrada. No hay una región de Chile asociada a este punto en los límites de referencia.',
            });
          }
        },
        error: (error: unknown) => {
          const reason = error instanceof LocationError ? error.reason : 'boundaries';
          const messages = {
            denied:
              'No autorizaste el acceso a tu ubicación. Puedes buscar un lugar manualmente o cambiar el permiso del navegador.',
            unsupported:
              'Este navegador no ofrece geolocalización. Busca una ubicación de Chile manualmente.',
            unavailable:
              'No pudimos obtener tu ubicación. Comprueba el servicio de ubicación o utiliza el buscador.',
            timeout:
              'La solicitud de ubicación tardó demasiado. Puedes volver a intentarlo o buscar un lugar.',
            boundaries:
              'Tu posición está disponible, pero no pudimos consultar las regiones de referencia. Usa el buscador de ubicaciones.',
          };
          this.locationStatus.set({ phase: 'error', message: messages[reason] });
        },
      });
  }
}
