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
  private initialized = false;
  private readonly locationState = signal<string | null>(null);
  private readonly cameraState = signal<MapCamera>(CHILE_CAMERA);
  private readonly filtersState = signal<ExplorationFilters>({ speciesId: '', habitatId: '' });
  readonly locationId = this.locationState.asReadonly();
  readonly camera = this.cameraState.asReadonly();
  readonly filters = this.filtersState.asReadonly();

  /** Una preferencia solo orienta el primer acceso, nunca sustituye una vista restaurada. */
  initializeDefault(location?: ExplorationLocation): void {
    if (this.initialized) return;
    this.initialized = true;
    if (location) this.selectLocation(location);
  }

  selectLocation(location: ExplorationLocation): void {
    this.initialized = true;
    this.locationState.set(location.id);
    this.cameraState.set({ center: location.center, zoom: location.zoom });
  }

  setCamera(camera: MapCamera): void {
    this.initialized = true;
    this.cameraState.set({ center: [...camera.center], zoom: camera.zoom });
  }

  setFilters(filters: ExplorationFilters): void {
    this.initialized = true;
    this.filtersState.set({ ...filters });
  }

  reset(): void {
    this.initialized = true;
    this.locationState.set(null);
    this.cameraState.set(CHILE_CAMERA);
    this.filtersState.set({ speciesId: '', habitatId: '' });
  }
}
