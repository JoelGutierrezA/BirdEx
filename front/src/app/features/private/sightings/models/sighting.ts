export interface SightingLocation {
  readonly latitude: number;
  readonly longitude: number;
  readonly name: string;
}

export interface SightingDraft {
  readonly visibility?: 'private' | 'public';
  readonly publicLocationMode?: 'approximate' | 'hidden';
  readonly birdId: string;
  readonly observedOn: string;
  readonly comments: string;
  readonly location: SightingLocation | null;
}

/** Registro personal local con preferencias para futuras vistas comunitarias. */
export interface PersonalSighting extends SightingDraft {
  readonly id: string;
  readonly visibility: 'private' | 'public';
  readonly photoId: string | null;
  readonly revision: number;
}

export interface SightingsSnapshot {
  readonly version: 1;
  readonly revision: number;
  readonly sightings: readonly PersonalSighting[];
  /** Limpieza idempotente después de confirmar la escritura de metadatos. */
  readonly pendingPhotoDeletes: readonly string[];
}

export type PhotoChange =
  | { readonly kind: 'keep' }
  | { readonly kind: 'remove' }
  | { readonly kind: 'replace'; readonly blob: Blob };

export interface LocationInput {
  readonly latitude: string;
  readonly longitude: string;
  readonly name: string;
}

export const EMPTY_SIGHTINGS: SightingsSnapshot = {
  version: 1,
  revision: 0,
  sightings: [],
  pendingPhotoDeletes: [],
};
export const MAX_COMMENT_LENGTH = 2000;
export const MAX_PLACE_LENGTH = 120;
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export class SightingError extends Error {
  constructor(
    readonly code: 'invalid' | 'storage' | 'quota' | 'conflict' | 'photo' | 'missing',
    message: string,
  ) {
    super(message);
  }
}
