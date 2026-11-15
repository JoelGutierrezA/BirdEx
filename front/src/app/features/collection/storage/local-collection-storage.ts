import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { defer, of } from 'rxjs';
import { CollectionSnapshot, EMPTY_COLLECTION_SNAPSHOT } from '../models/collection';
import { CollectionLoadResult, CollectionStorage } from './collection-storage';
import { validateCollectionSnapshot } from './collection-validation';

export const COLLECTION_STORAGE_KEY = 'birdex.collections.v1';

@Injectable({ providedIn: 'root' })
export class LocalCollectionStorage extends CollectionStorage {
  private readonly document = inject(DOCUMENT);

  removePersonalData() {
    return defer(() => {
      try {
        const storage = this.document.defaultView?.localStorage;
        if (!storage) return of(false);
        storage.removeItem(COLLECTION_STORAGE_KEY);
        return of(storage.getItem(COLLECTION_STORAGE_KEY) === null);
      } catch {
        return of(false);
      }
    });
  }

  load() {
    return defer(() => {
      try {
        const storage = this.document.defaultView?.localStorage;
        if (!storage)
          return of<CollectionLoadResult>({
            state: EMPTY_COLLECTION_SNAPSHOT,
            issue: 'unavailable',
          });
        const raw = storage.getItem(COLLECTION_STORAGE_KEY);
        if (raw === null)
          return of<CollectionLoadResult>({ state: EMPTY_COLLECTION_SNAPSHOT, issue: null });
        try {
          const result = validateCollectionSnapshot(JSON.parse(raw) as unknown);
          return of<CollectionLoadResult>({
            state: result.state,
            issue: result.repaired ? 'invalid' : null,
          });
        } catch {
          return of<CollectionLoadResult>({ state: EMPTY_COLLECTION_SNAPSHOT, issue: 'invalid' });
        }
      } catch {
        return of<CollectionLoadResult>({ state: EMPTY_COLLECTION_SNAPSHOT, issue: 'unavailable' });
      }
    });
  }

  save(state: CollectionSnapshot) {
    return defer(() => {
      try {
        const storage = this.document.defaultView?.localStorage;
        if (!storage) return of(false);
        // Serializar solo el contrato permitido, incluso ante propiedades adicionales en runtime.
        const clean = validateCollectionSnapshot(state).state;
        storage.setItem(COLLECTION_STORAGE_KEY, JSON.stringify(clean));
        return of(true);
      } catch {
        return of(false);
      }
    });
  }
}
