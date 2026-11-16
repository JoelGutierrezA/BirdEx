import { DOCUMENT } from '@angular/common';
import { Injectable, InjectionToken, inject } from '@angular/core';
import {
  PersonalSighting,
  PhotoChange,
  SightingDraft,
  SightingError,
  SightingsSnapshot,
} from '../models/sighting';
import { validateSightingDraft } from '../models/sighting-validation';
import { IndexedDbPhotoStorage } from './indexeddb-photo-storage';
import { LocalSightingMetadata, MetadataReadResult } from './local-sighting-metadata';
import {
  PhotoStorage,
  SightingEraseResult,
  SightingLoadResult,
  SightingRepository,
} from './sighting-repository';

export const PHOTO_STORAGE = new InjectionToken<PhotoStorage>('SightingPhotoStorage', {
  providedIn: 'root',
  factory: () => inject(IndexedDbPhotoStorage),
});

function uniqueId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `local-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
  );
}

@Injectable({ providedIn: 'root' })
export class LocalSightingRepository extends SightingRepository {
  private readonly metadata = inject(LocalSightingMetadata);
  private readonly photos = inject(PHOTO_STORAGE);
  private readonly document = inject(DOCUMENT);
  private queue: Promise<unknown> = Promise.resolve();

  load(): Promise<SightingLoadResult> {
    return this.exclusive(async () => {
      const current = this.metadata.read();
      if (current.issue) return this.result(current, false);
      return this.cleanup(current);
    });
  }

  save(
    draft: SightingDraft,
    photo: PhotoChange,
    id?: string,
    expectedRevision?: number,
  ): Promise<SightingLoadResult & { id: string }> {
    return this.exclusive(async () => {
      const clean = validateSightingDraft(draft);
      const current = this.readWritable();
      const existing = id
        ? current.snapshot.sightings.find((record) => record.id === id)
        : undefined;
      if (id && !existing)
        throw new SightingError('missing', 'Este avistamiento ya no está disponible.');
      if (existing && existing.revision !== expectedRevision)
        throw new SightingError(
          'conflict',
          'El avistamiento cambió desde que lo abriste. Recarga antes de editarlo.',
        );
      let newPhotoId: string | null = null;
      if (photo.kind === 'replace') {
        newPhotoId = uniqueId();
        await this.photos.put(newPhotoId, photo.blob);
      }
      const record: PersonalSighting = {
        ...clean,
        id: existing?.id ?? uniqueId(),
        visibility: clean.visibility ?? 'private',
        revision: (existing?.revision ?? 0) + 1,
        photoId: photo.kind === 'keep' ? (existing?.photoId ?? null) : newPhotoId,
      };
      const sightings = existing
        ? current.snapshot.sightings.map((entry) => (entry.id === existing.id ? record : entry))
        : [...current.snapshot.sightings, record];
      const pending = [...current.snapshot.pendingPhotoDeletes];
      if (existing?.photoId && existing.photoId !== record.photoId) pending.push(existing.photoId);
      const snapshot = this.nextSnapshot(current.snapshot, sightings, pending);
      let raw: string;
      try {
        raw = this.metadata.write(snapshot, current.raw);
      } catch (error) {
        // El registro anterior sigue intacto. Una limpieza de arranque reintenta si falla el rollback.
        if (newPhotoId) {
          try {
            await this.photos.delete(newPhotoId);
          } catch {
            /* Recuperación por barrido posterior. */
          }
        }
        throw error;
      }
      return { ...(await this.cleanup({ snapshot, raw, issue: null })), id: record.id };
    });
  }

  remove(id: string, expectedRevision: number): Promise<SightingLoadResult> {
    return this.exclusive(async () => {
      const current = this.readWritable();
      const existing = current.snapshot.sightings.find((record) => record.id === id);
      if (!existing) throw new SightingError('missing', 'Este avistamiento ya no está disponible.');
      if (existing.revision !== expectedRevision)
        throw new SightingError('conflict', 'El avistamiento cambió. Recarga antes de eliminarlo.');
      const pending = [
        ...current.snapshot.pendingPhotoDeletes,
        ...(existing.photoId ? [existing.photoId] : []),
      ];
      const snapshot = this.nextSnapshot(
        current.snapshot,
        current.snapshot.sightings.filter((record) => record.id !== id),
        pending,
      );
      const raw = this.metadata.write(snapshot, current.raw);
      return this.cleanup({ snapshot, raw, issue: null });
    });
  }

  recover(): Promise<SightingLoadResult> {
    return this.exclusive(async () => {
      const current = this.metadata.read();
      if (current.issue === 'unavailable') throw this.unavailable();
      const snapshot = { ...current.snapshot, revision: current.snapshot.revision + 1 };
      const raw = this.metadata.write(snapshot, current.raw);
      return this.cleanup({ snapshot, raw, issue: null });
    });
  }

  getPhoto(id: string): Promise<Blob | undefined> {
    return this.photos.get(id);
  }

  erasePersonalData(): Promise<SightingEraseResult> {
    return this.exclusive(async () => {
      // Primero quitar referencias: si falla, no tocar fotos todavía asociadas.
      this.metadata.removePersonalData();
      let photosDeleted = false;
      try {
        await this.photos.clearPersonalPhotos();
        photosDeleted = true;
      } catch {
        // El store sigue disponible para reintentar. load() también limpia fotos huérfanas.
      }
      return { sightings: [], issue: null, cleanupPending: !photosDeleted, photosDeleted };
    });
  }

  private readWritable(): MetadataReadResult {
    const current = this.metadata.read();
    if (current.issue === 'unavailable') throw this.unavailable();
    if (current.issue === 'invalid')
      throw new SightingError(
        'invalid',
        'Revisa y recupera los datos dañados antes de guardar cambios. No hemos sobrescrito tus registros.',
      );
    return current;
  }

  private nextSnapshot(
    current: SightingsSnapshot,
    sightings: readonly PersonalSighting[],
    pending: readonly string[],
  ): SightingsSnapshot {
    const referenced = new Set(
      sightings.flatMap((record) => (record.photoId ? [record.photoId] : [])),
    );
    return {
      version: 1,
      revision: current.revision + 1,
      sightings,
      pendingPhotoDeletes: [...new Set(pending)].filter((id) => !referenced.has(id)),
    };
  }

  private async cleanup(current: MetadataReadResult): Promise<SightingLoadResult> {
    const referenced = new Set(
      current.snapshot.sightings.flatMap((record) => (record.photoId ? [record.photoId] : [])),
    );
    let candidates = [...current.snapshot.pendingPhotoDeletes];
    try {
      candidates = [
        ...new Set([
          ...candidates,
          ...(await this.photos.listIds()).filter((id) => !referenced.has(id)),
        ]),
      ];
    } catch {
      return this.result(current, referenced.size > 0 || candidates.length > 0);
    }
    const failed: string[] = [];
    for (const id of candidates) {
      try {
        await this.photos.delete(id);
      } catch {
        failed.push(id);
      }
    }
    if (JSON.stringify(failed) !== JSON.stringify(current.snapshot.pendingPhotoDeletes)) {
      const snapshot = {
        ...current.snapshot,
        revision: current.snapshot.revision + 1,
        pendingPhotoDeletes: failed,
      };
      try {
        const raw = this.metadata.write(snapshot, current.raw);
        current = { snapshot, raw, issue: null };
      } catch {
        return this.result(current, true);
      }
    }
    return this.result(current, failed.length > 0);
  }

  private result(current: MetadataReadResult, cleanupPending: boolean): SightingLoadResult {
    return { sightings: current.snapshot.sightings, issue: current.issue, cleanupPending };
  }

  private exclusive<T>(operation: () => Promise<T>): Promise<T> {
    const pending = this.queue.then(() => {
      const locks = this.document.defaultView?.navigator.locks;
      return locks ? locks.request('birdex.sightings', operation) : operation();
    });
    this.queue = pending.then(
      () => undefined,
      () => undefined,
    );
    return pending;
  }

  private unavailable(): SightingError {
    return new SightingError(
      'storage',
      'No pudimos leer los avistamientos del navegador. No sobrescribimos el historial. Revisa el permiso de almacenamiento y recarga.',
    );
  }
}
