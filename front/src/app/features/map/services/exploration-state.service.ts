import { Injectable, signal } from '@angular/core';
import {
  CHILE_CAMERA,
  ExplorationFilters,
  ExplorationLocation,
  MapCamera,
} from '../models/exploration';

/** Estado efímero de navegación. No utiliza almacenamiento del navegador ni guarda posiciones GPS. */
@Injectable({ providedIn: 'root' })
export class ExplorationStateService {
  private readonly locationState = signal<string | null>(null);
  private readonly cameraState = signal<MapCamera>(CHILE_CAMERA);
  private readonly filtersState = signal<ExplorationFilters>({ speciesId: '', habitatId: '' });
  readonly locationId = this.locationState.asReadonly();
  readonly camera = this.cameraState.asReadonly();
  readonly filters = this.filtersState.asReadonly();

  selectLocation(location: ExplorationLocation): void {
    this.locationState.set(location.id);
    this.cameraState.set({ center: location.center, zoom: location.zoom });
  }

  setCamera(camera: MapCamera): void {
    this.cameraState.set({ center: [...camera.center], zoom: camera.zoom });
  }

  setFilters(filters: ExplorationFilters): void {
    this.filtersState.set({ ...filters });
  }

  reset(): void {
    this.locationState.set(null);
    this.cameraState.set(CHILE_CAMERA);
    this.filtersState.set({ speciesId: '', habitatId: '' });
  }
}
