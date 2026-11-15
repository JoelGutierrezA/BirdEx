import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { Icon } from '../../../../../shared/components/icon/icon';
import { MapCanvas } from '../../../map/components/map-canvas/map-canvas';
import { CHILE_CAMERA, Coordinates, MapFocus } from '../../../map/models/exploration';
import { GeolocationService, LocationError } from '../../../map/services/geolocation.service';
import { LocationInput, MAX_PLACE_LENGTH } from '../../models/sighting';
import { parseLocation } from '../../models/sighting-validation';

@Component({
  selector: 'app-location-picker',
  imports: [FormsModule, Icon, MapCanvas],
  templateUrl: './location-picker.html',
  styleUrl: './location-picker.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocationPicker {
  readonly value = input<LocationInput | null>(null);
  readonly disabled = input(false);
  readonly locationChange = output<LocationInput | null>();
  protected readonly mapOpen = signal(false);
  protected readonly locating = signal(false);
  protected readonly message = signal('');
  protected readonly point = computed<Coordinates | null>(() => {
    try {
      const location = parseLocation(this.value());
      return location ? [location.longitude, location.latitude] : null;
    } catch {
      return null;
    }
  });
  protected readonly camera = computed(() =>
    this.point() ? { center: this.point()!, zoom: 10 } : CHILE_CAMERA,
  );
  protected readonly focus = signal<MapFocus | null>(null);
  protected readonly placeMax = MAX_PLACE_LENGTH;
  private readonly geolocation = inject(GeolocationService);
  private readonly destroyRef = inject(DestroyRef);
  private subscription?: Subscription;
  private request = 0;

  constructor() {
    effect(() => {
      const point = this.point();
      if (point) this.focus.set({ center: point, zoom: 10, requestId: ++this.request });
    });
  }

  protected edit(openMap = false): void {
    this.cancelLocation();
    this.message.set('');
    if (!this.value()) this.locationChange.emit({ latitude: '', longitude: '', name: '' });
    if (openMap) this.mapOpen.set(true);
  }
  protected update(key: keyof LocationInput, value: string): void {
    this.cancelLocation();
    this.message.set('');
    this.locationChange.emit({
      latitude: '',
      longitude: '',
      name: '',
      ...this.value(),
      [key]: value,
    });
  }
  protected pick(coordinate: Coordinates): void {
    this.cancelLocation();
    this.message.set('Punto seleccionado. Puedes ajustar sus coordenadas.');
    this.locationChange.emit({
      latitude: coordinate[1].toFixed(6),
      longitude: coordinate[0].toFixed(6),
      name: this.value()?.name ?? '',
    });
  }
  protected clear(): void {
    this.cancelLocation();
    this.locationChange.emit(null);
    this.mapOpen.set(false);
    this.message.set('El avistamiento se guardará sin ubicación.');
  }
  protected locate(): void {
    this.cancelLocation();
    this.locating.set(true);
    this.message.set('Solicitando ubicación al navegador…');
    this.subscription = this.geolocation
      .locate()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (coordinates) => {
          this.pick(coordinates);
          this.message.set('Ubicación obtenida. Revisa las coordenadas antes de guardar.');
        },
        error: (error: unknown) => {
          const reason = error instanceof LocationError ? error.reason : 'unavailable';
          const messages = {
            denied:
              'No autorizaste la ubicación. Puedes elegir un punto, introducir coordenadas o guardar sin ubicación.',
            unsupported:
              'Este navegador no ofrece geolocalización. Puedes introducir coordenadas o guardar sin ubicación.',
            timeout: 'La ubicación tardó demasiado. Reintenta o selecciona un punto manualmente.',
            unavailable:
              'No pudimos obtener la ubicación. Puedes introducir coordenadas o guardar sin ubicación.',
          };
          this.locating.set(false);
          this.message.set(messages[reason]);
        },
      });
  }
  private cancelLocation(): void {
    this.subscription?.unsubscribe();
    this.locating.set(false);
  }
}
