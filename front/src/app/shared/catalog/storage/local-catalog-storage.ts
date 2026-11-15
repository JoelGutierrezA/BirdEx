import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import {
  CatalogSnapshot,
  EMPTY_CATALOG_SNAPSHOT,
  validateCatalogSnapshot,
} from '../models/catalog-overlay';
import { CatalogLoadResult, CatalogStorage } from './catalog-storage';
export const CATALOG_STORAGE_KEY = 'birdex.admin-catalog.v1';
const MAX_CATALOG_BYTES = 2 * 1024 * 1024;
@Injectable({ providedIn: 'root' })
export class LocalCatalogStorage extends CatalogStorage {
  private readonly document = inject(DOCUMENT);
  load(): CatalogLoadResult {
    try {
      const storage = this.document.defaultView?.localStorage;
      if (!storage) throw new Error('unavailable');
      const raw = storage.getItem(CATALOG_STORAGE_KEY);
      if (raw === null) return { snapshot: EMPTY_CATALOG_SNAPSHOT, raw, issue: null };
      try {
        if (raw.length * 2 > MAX_CATALOG_BYTES) throw new Error('oversized');
        return { snapshot: validateCatalogSnapshot(JSON.parse(raw)), raw, issue: null };
      } catch {
        return { snapshot: EMPTY_CATALOG_SNAPSHOT, raw, issue: 'corrupt' };
      }
    } catch {
      return { snapshot: EMPTY_CATALOG_SNAPSHOT, raw: null, issue: 'unavailable' };
    }
  }
  save(snapshot: CatalogSnapshot, expectedRaw: string | null): string {
    const raw = JSON.stringify(validateCatalogSnapshot(snapshot));
    if (raw.length * 2 > MAX_CATALOG_BYTES)
      throw new Error('El catálogo local alcanzó su límite de 2 MiB. No se guardaron cambios.');
    try {
      const storage = this.document.defaultView?.localStorage;
      if (!storage) throw new Error('unavailable');
      if (storage.getItem(CATALOG_STORAGE_KEY) !== expectedRaw) throw new Error('conflict');
      storage.setItem(CATALOG_STORAGE_KEY, raw);
      return raw;
    } catch (error) {
      throw new Error(
        error instanceof Error && error.message === 'conflict'
          ? 'El catálogo cambió en otra pestaña. Reintenta la lectura antes de guardar.'
          : 'No pudimos guardar el catálogo. El almacenamiento puede estar bloqueado o lleno. Los cambios anteriores se conservan.',
      );
    }
  }
}
