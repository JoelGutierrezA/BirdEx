import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { MAX_PHOTO_BYTES, PHOTO_TYPES, SightingError } from '../models/sighting';
import { PhotoStorage } from './sighting-repository';

export const PHOTO_DATABASE = 'birdex-sightings-photos';
export const PHOTO_STORE = 'photos';

@Injectable({ providedIn: 'root' })
export class IndexedDbPhotoStorage implements PhotoStorage {
  private readonly document = inject(DOCUMENT);
  private connection?: Promise<IDBDatabase>;

  async put(id: string, blob: Blob): Promise<void> {
    await this.transaction('readwrite', (store) => store.put(blob, id));
  }
  async get(id: string): Promise<Blob | undefined> {
    const value = await this.transaction('readonly', (store) => store.get(id));
    if (value === undefined) return undefined;
    if (
      !(value instanceof Blob) ||
      !PHOTO_TYPES.includes(value.type as (typeof PHOTO_TYPES)[number]) ||
      value.size === 0 ||
      value.size > MAX_PHOTO_BYTES
    )
      throw new SightingError(
        'photo',
        'La fotografía local está dañada. Puedes reemplazarla al editar.',
      );
    return value;
  }
  async delete(id: string): Promise<void> {
    await this.transaction('readwrite', (store) => store.delete(id));
  }
  async listIds(): Promise<readonly string[]> {
    const keys = await this.transaction('readonly', (store) => store.getAllKeys());
    return (keys as IDBValidKey[]).filter((key): key is string => typeof key === 'string');
  }

  /** Solo el store de fotos personales de BirdEx, nunca la base ni otros stores. */
  async clearPersonalPhotos(): Promise<void> {
    await this.transaction('readwrite', (store) => store.clear());
  }

  private open(): Promise<IDBDatabase> {
    if (this.connection) return this.connection;
    this.connection = new Promise<IDBDatabase>((resolve, reject) => {
      try {
        const factory = this.document.defaultView?.indexedDB;
        if (!factory) throw new Error('unavailable');
        const request = factory.open(PHOTO_DATABASE, 1);
        let rejected = false;
        const fail = () => {
          rejected = true;
          reject(this.error());
        };
        request.onupgradeneeded = () => request.result.createObjectStore(PHOTO_STORE);
        request.onerror = fail;
        request.onblocked = fail;
        request.onsuccess = () => {
          const database = request.result;
          if (rejected) {
            database.close();
            return;
          }
          database.onversionchange = () => {
            database.close();
            this.connection = undefined;
          };
          resolve(database);
        };
      } catch {
        reject(this.error());
      }
    }).catch((error: unknown) => {
      this.connection = undefined;
      throw error;
    });
    return this.connection;
  }

  private async transaction(
    mode: IDBTransactionMode,
    operation: (store: IDBObjectStore) => IDBRequest,
  ): Promise<unknown> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      try {
        const transaction = database.transaction(PHOTO_STORE, mode);
        const request = operation(transaction.objectStore(PHOTO_STORE));
        let result: unknown;
        request.onsuccess = () => {
          result = request.result;
        };
        transaction.oncomplete = () => resolve(result);
        transaction.onabort = () => reject(this.error());
        transaction.onerror = () => reject(this.error());
      } catch {
        reject(this.error());
      }
    });
  }
  private error(): SightingError {
    return new SightingError(
      'photo',
      'No pudimos acceder a las fotografías locales. IndexedDB puede estar bloqueado o sin espacio. Puedes reintentar o guardar sin fotografía.',
    );
  }
}
