import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { EMPTY_SIGHTINGS, SightingError, SightingsSnapshot } from '../models/sighting';
import { validateSightingsSnapshot } from '../models/sighting-validation';

export const SIGHTINGS_STORAGE_KEY = 'birdex.sightings.v1';
export const MAX_METADATA_BYTES = 1024 * 1024;
export interface MetadataReadResult {
  readonly snapshot: SightingsSnapshot;
  readonly raw: string | null;
  readonly issue: 'invalid' | 'unavailable' | null;
}

@Injectable({ providedIn: 'root' })
export class LocalSightingMetadata {
  private readonly document = inject(DOCUMENT);

  removePersonalData(): void {
    try {
      const storage = this.document.defaultView?.localStorage;
      if (!storage) throw new Error('unavailable');
      storage.removeItem(SIGHTINGS_STORAGE_KEY);
      if (storage.getItem(SIGHTINGS_STORAGE_KEY) !== null) throw new Error('not-removed');
    } catch {
      throw new SightingError(
        'storage',
        'No pudimos eliminar el historial. Sus fotografías se conservaron para evitar registros sin imagen.',
      );
    }
  }

  read(): MetadataReadResult {
    let raw: string | null;
    try {
      const storage = this.document.defaultView?.localStorage;
      if (!storage) throw new Error('unavailable');
      raw = storage.getItem(SIGHTINGS_STORAGE_KEY);
    } catch {
      return { snapshot: EMPTY_SIGHTINGS, raw: null, issue: 'unavailable' };
    }
    if (raw === null) return { snapshot: EMPTY_SIGHTINGS, raw, issue: null };
    try {
      if (raw.length * 2 > MAX_METADATA_BYTES) throw new Error('oversized');
      const result = validateSightingsSnapshot(JSON.parse(raw) as unknown);
      return { snapshot: result.snapshot, raw, issue: result.invalid ? 'invalid' : null };
    } catch {
      return { snapshot: EMPTY_SIGHTINGS, raw, issue: 'invalid' };
    }
  }

  write(snapshot: SightingsSnapshot, expectedRaw: string | null): string {
    const raw = JSON.stringify({
      version: 1,
      revision: snapshot.revision,
      sightings: snapshot.sightings.map((sighting) => ({
        id: sighting.id,
        visibility: sighting.visibility,
        publicLocationMode: sighting.publicLocationMode ?? 'approximate',
        revision: sighting.revision,
        birdId: sighting.birdId,
        observedOn: sighting.observedOn,
        comments: sighting.comments,
        photoId: sighting.photoId,
        location: sighting.location
          ? {
              latitude: sighting.location.latitude,
              longitude: sighting.location.longitude,
              name: sighting.location.name,
            }
          : null,
      })),
      pendingPhotoDeletes: [...snapshot.pendingPhotoDeletes],
    });
    if (raw.length * 2 > MAX_METADATA_BYTES)
      throw new SightingError(
        'quota',
        'El historial alcanzó el límite local de metadatos (1 MiB). No se guardó el cambio.',
      );
    try {
      const storage = this.document.defaultView?.localStorage;
      if (!storage) throw new Error('unavailable');
      if (storage.getItem(SIGHTINGS_STORAGE_KEY) !== expectedRaw)
        throw new SightingError(
          'conflict',
          'Los registros cambiaron en otra pestaña. Recarga y vuelve a intentarlo.',
        );
      storage.setItem(SIGHTINGS_STORAGE_KEY, raw);
      return raw;
    } catch (error) {
      if (error instanceof SightingError) throw error;
      throw new SightingError(
        'storage',
        'No pudimos guardar los metadatos. El almacenamiento puede estar lleno o bloqueado. Tus cambios siguen en el formulario.',
      );
    }
  }
}
