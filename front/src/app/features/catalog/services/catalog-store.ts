import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { BIRDS } from '../data/birds.mock';
import { Bird } from '../models/bird';
import {
  BirdDraft,
  CatalogEntry,
  CatalogSnapshot,
  CatalogStorageIssue,
  validateBirdDraft,
  draftFromBird,
} from '../models/catalog-overlay';
import { CatalogStorage } from '../storage/catalog-storage';
import { CATALOG_STORAGE_KEY, LocalCatalogStorage } from '../storage/local-catalog-storage';
export const CATALOG_STORAGE = new InjectionToken<CatalogStorage>('CatalogStorage', {
  providedIn: 'root',
  factory: () => inject(LocalCatalogStorage),
});
@Injectable({ providedIn: 'root' })
export class CatalogStore {
  private readonly storage = inject(CATALOG_STORAGE);
  private readonly loaded = this.storage.load();
  private readonly snapshot = signal(this.loaded.snapshot);
  private raw = this.loaded.raw;
  readonly issue = signal<CatalogStorageIssue>(this.loaded.issue);
  readonly entries = computed<readonly CatalogEntry[]>(() => {
    const changes = this.snapshot().changes;
    return [
      ...BIRDS.map((bird) => ({
        ...(changes.find((entry) => entry.bird.id === bird.id) ?? {
          bird,
          visible: true,
          deleted: false,
        }),
        original: true,
      })),
      ...changes
        .filter((entry) => !BIRDS.some((base) => base.id === entry.bird.id))
        .map((entry) => ({ ...entry, original: false })),
    ];
  });
  private readonly updates = new BehaviorSubject(this.entries());
  readonly entries$ = this.updates.asObservable();
  constructor() {
    const window = inject(DOCUMENT).defaultView;
    const listener = (event: StorageEvent) => {
      if (event.key === CATALOG_STORAGE_KEY || event.key === null) this.reload();
    };
    window?.addEventListener?.('storage', listener);
    inject(DestroyRef).onDestroy(() => window?.removeEventListener?.('storage', listener));
  }
  reload(): void {
    const loaded = this.storage.load();
    this.issue.set(loaded.issue);
    if (loaded.issue) return;
    this.raw = loaded.raw;
    this.snapshot.set(loaded.snapshot);
    this.updates.next(this.entries());
  }
  saveBird(draft: BirdDraft, editingId?: string, expectedBird?: Bird): string {
    const bird = validateBirdDraft(draft);
    const existing = this.entries().find((entry) => entry.bird.id === (editingId ?? bird.id));
    if (editingId && (!existing || existing.deleted))
      throw new Error('Esta especie ya no está disponible para editar.');
    if (editingId && bird.id !== editingId)
      throw new Error('El identificador de una especie existente no se puede cambiar.');
    if (
      expectedBird &&
      existing &&
      JSON.stringify(draftFromBird(expectedBird)) !== JSON.stringify(draftFromBird(existing.bird))
    )
      throw new Error(
        'La especie cambió mientras la editabas. Vuelve al catálogo y abre de nuevo su ficha antes de guardar.',
      );
    if (!editingId && existing)
      throw new Error(
        'El identificador ya existe o está reservado por registros históricos. Elige otro.',
      );
    this.commit({
      version: 1,
      changes: [
        ...this.snapshot().changes.filter((entry) => entry.bird.id !== bird.id),
        { bird, visible: existing?.visible ?? true, deleted: false },
      ],
    });
    return bird.id;
  }
  setVisibility(id: string, visible: boolean): void {
    const entry = this.entry(id);
    this.commit({
      version: 1,
      changes: [
        ...this.snapshot().changes.filter((change) => change.bird.id !== id),
        { bird: entry.bird, visible, deleted: false },
      ],
    });
  }
  removeCreated(id: string): void {
    const entry = this.entry(id);
    if (entry.original)
      throw new Error(
        'Las 12 especies originales no se pueden eliminar. Puedes cambiar su visibilidad.',
      );
    // Una baja del catálogo conserva la ficha y el ID para colecciones y avistamientos históricos.
    this.commit({
      version: 1,
      changes: [
        ...this.snapshot().changes.filter((change) => change.bird.id !== id),
        { bird: entry.bird, visible: false, deleted: true },
      ],
    });
  }
  private entry(id: string): CatalogEntry {
    const entry = this.entries().find((entry) => entry.bird.id === id && !entry.deleted);
    if (!entry) throw new Error('No encontramos esta especie en el catálogo administrativo.');
    return entry;
  }
  private commit(snapshot: CatalogSnapshot): void {
    if (this.issue())
      throw new Error(
        'No se puede guardar mientras los cambios locales estén dañados o no se puedan leer. Reintenta la lectura.',
      );
    const raw = this.storage.save(snapshot, this.raw);
    this.raw = raw;
    this.snapshot.set(snapshot);
    this.updates.next(this.entries());
  }
}
