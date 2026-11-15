import { PersonalSighting, PhotoChange, SightingDraft } from '../models/sighting';

export interface SightingLoadResult {
  readonly sightings: readonly PersonalSighting[];
  readonly issue: 'invalid' | 'unavailable' | null;
  readonly cleanupPending: boolean;
}

export interface SightingEraseResult extends SightingLoadResult {
  readonly photosDeleted: boolean;
}

/** La API futura reemplaza este contrato; los componentes no conocen los almacenes locales. */
export abstract class SightingRepository {
  abstract load(): Promise<SightingLoadResult>;
  abstract save(
    draft: SightingDraft,
    photo: PhotoChange,
    id?: string,
    expectedRevision?: number,
  ): Promise<SightingLoadResult & { id: string }>;
  abstract remove(id: string, expectedRevision: number): Promise<SightingLoadResult>;
  abstract recover(): Promise<SightingLoadResult>;
  abstract getPhoto(id: string): Promise<Blob | undefined>;
  abstract erasePersonalData(): Promise<SightingEraseResult>;
}

export interface PhotoStorage {
  put(id: string, blob: Blob): Promise<void>;
  get(id: string): Promise<Blob | undefined>;
  delete(id: string): Promise<void>;
  listIds(): Promise<readonly string[]>;
  clearPersonalPhotos(): Promise<void>;
}
