import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Subject, catchError, concatMap, firstValueFrom, forkJoin, of, take, tap } from 'rxjs';
import { SightingsService } from '../../sightings/services/sightings.service';
import { CatalogService } from '../../../../shared/catalog/services/catalog.service';
import { Bird } from '../../../../shared/catalog/models/bird';
import { CatalogOptions } from '../../../../shared/catalog/models/catalog';
import {
  COLLECTION_DESCRIPTION_MAX,
  COLLECTION_NAME_MAX,
  CollectionDraft,
  CollectionProgress,
  CollectionSnapshot,
  CollectionView,
  EMPTY_COLLECTION_SNAPSHOT,
} from '../models/collection';
import { CollectionStorage } from '../storage/collection-storage';
import { LocalCollectionStorage } from '../storage/local-collection-storage';

export const COLLECTION_STORAGE = new InjectionToken<CollectionStorage>('CollectionStorage', {
  providedIn: 'root',
  factory: () => inject(LocalCollectionStorage),
});

@Injectable({ providedIn: 'root' })
export class CollectionService {
  private readonly catalog = inject(CatalogService);
  private readonly storage = inject(COLLECTION_STORAGE);
  private readonly sightings = inject(SightingsService);
  private readonly state = signal<CollectionSnapshot>(EMPTY_COLLECTION_SNAPSHOT);
  private readonly catalogBirds = toSignal(this.catalog.allBirds(), {
    initialValue: [] as readonly Bird[],
  });
  private readonly catalogOptions = toSignal(this.catalog.getOptions(), {
    initialValue: {
      countries: [],
      regions: [],
      habitats: [],
      families: [],
    } as CatalogOptions,
  });
  private readonly phase = signal<'loading' | 'ready' | 'error'>('loading');
  private readonly storageUnavailable = signal(false);
  private sourceUnavailable = false;
  private readonly recovered = signal(false);
  private readonly writes = new Subject<{
    state: CollectionSnapshot;
    resolve?: (saved: boolean) => void;
  }>();
  private lastWrite = Promise.resolve(true);
  readonly birds = computed(() => {
    const referenced = new Set([
      ...this.state().discoveredBirdIds,
      ...this.state().collections.flatMap((list) => list.birdIds),
      ...this.sightings.records().map((record) => record.birdId),
    ]);
    return this.catalogBirds().filter(
      (bird) => this.catalog.isVisible(bird.id) || referenced.has(bird.id),
    );
  });
  readonly options = this.catalogOptions;
  readonly ready = computed(() => this.phase() === 'ready');
  readonly loading = computed(() => this.phase() === 'loading');
  readonly error = computed(() => this.phase() === 'error');
  readonly personalCollections = computed(() => this.state().collections);
  readonly discoveredIds = computed<ReadonlySet<string>>(() => {
    const known = new Set(this.birds().map((bird) => bird.id));
    return new Set(
      [...this.state().discoveredBirdIds, ...this.sightings.counts().keys()].filter((id) =>
        known.has(id),
      ),
    );
  });
  readonly progress = computed(() => this.progressFor(this.birds().map((bird) => bird.id)));
  readonly storageNotice = computed(() =>
    this.storageUnavailable()
      ? 'No pudimos guardar en este navegador. Puedes continuar, pero los cambios pueden perderse al cerrar o recargar.'
      : this.recovered()
        ? 'Encontramos datos guardados inválidos. Recuperamos las entradas válidas; revisa tu progreso y tus colecciones.'
        : '',
  );
  readonly collections = computed<readonly CollectionView[]>(() => {
    const birds = this.birds();
    const geographic = [
      {
        id: 'country:CL',
        name: 'Chile',
        kind: 'country' as const,
        description: 'Todas las especies de Chile disponibles en este catálogo demostrativo.',
        birdIds: birds
          .filter((bird) => bird.locations.some((place) => place.countryId === 'CL'))
          .map((bird) => bird.id),
      },
      ...this.options()
        .regions.filter((region) => region.countryId === 'CL')
        .map((region) => ({
          id: `region:${region.id}`,
          name: region.name,
          kind: 'region' as const,
          description: 'Especies asociadas a la región en el catálogo demostrativo.',
          birdIds: birds
            .filter((bird) =>
              bird.locations.some(
                (place) => place.countryId === region.countryId && place.regionId === region.id,
              ),
            )
            .map((bird) => bird.id),
        })),
    ];
    return [
      ...geographic,
      ...this.personalCollections().map((collection) => ({
        ...collection,
        birdIds: collection.birdIds.filter((id) => birds.some((bird) => bird.id === id)),
        id: `custom:${collection.id}`,
        kind: 'custom' as const,
      })),
    ].map((collection) => ({ ...collection, progress: this.progressFor(collection.birdIds) }));
  });

  constructor() {
    this.writes
      .pipe(
        concatMap(({ state, resolve }) =>
          this.storage.save(state).pipe(
            catchError(() => of(false)),
            tap((saved) => resolve?.(saved)),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((saved) => this.storageUnavailable.set(!saved));
    forkJoin({
      birds: this.catalog.allBirds().pipe(take(1)),
      options: this.catalog.getOptions().pipe(take(1)),
      stored: this.storage
        .load()
        .pipe(
          catchError(() => of({ state: EMPTY_COLLECTION_SNAPSHOT, issue: 'unavailable' as const })),
        ),
    })
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: ({ stored }) => {
          // La disponibilidad del catálogo nunca elimina referencias del almacenamiento personal.
          const state = stored.state;
          this.state.set(state);
          this.storageUnavailable.set(stored.issue === 'unavailable');
          this.sourceUnavailable = stored.issue === 'unavailable';
          this.recovered.set(stored.issue === 'invalid');
          this.phase.set('ready');
          if (this.recovered()) void this.update(state);
        },
        error: () => this.phase.set('error'),
      });
  }

  isDiscovered(id: string): boolean {
    return this.discoveredIds().has(id);
  }

  /** Invocado solo tras la confirmación de Configuración; no modifica preferencias. */
  async erasePersonalData(): Promise<boolean> {
    if (this.loading()) return false;
    await this.lastWrite;
    const removed = await firstValueFrom(
      this.storage.removePersonalData().pipe(catchError(() => of(false))),
    );
    if (removed) {
      this.state.set(EMPTY_COLLECTION_SNAPSHOT);
      this.sourceUnavailable = false;
      this.recovered.set(false);
    }
    this.storageUnavailable.set(!removed);
    return removed;
  }

  isManuallyDiscovered(id: string): boolean {
    return this.state().discoveredBirdIds.includes(id);
  }
  sightingCount(id: string): number {
    return this.sightings.count(id);
  }

  /** Se confirma la persistencia antes de eliminar el último avistamiento con «conservar». */
  async retainDiscovery(id: string): Promise<boolean> {
    if (this.sourceUnavailable || !this.ready() || !this.birds().some((bird) => bird.id === id))
      return false;
    if (this.isManuallyDiscovered(id)) return this.lastWrite;
    const previous = this.state();
    const next = { ...previous, discoveredBirdIds: [...previous.discoveredBirdIds, id] };
    const saved = await this.update(next);
    if (!saved && this.state() === next) this.state.set(previous);
    return saved;
  }

  setDiscovered(id: string, discovered: boolean): void {
    if (
      !this.ready() ||
      !this.birds().some((bird) => bird.id === id) ||
      this.isManuallyDiscovered(id) === discovered
    )
      return;
    const ids = new Set(this.state().discoveredBirdIds);
    if (discovered) ids.add(id);
    else ids.delete(id);
    this.update({ ...this.state(), discoveredBirdIds: [...ids] });
  }

  toggleDiscovered(id: string): void {
    if (this.sightingCount(id) > 0) return;
    this.setDiscovered(id, !this.isDiscovered(id));
  }

  createCollection(draft: CollectionDraft): string | null {
    const clean = this.cleanDraft(draft);
    if (!clean || !this.ready()) return null;
    let id: string;
    do {
      id =
        globalThis.crypto?.randomUUID?.() ??
        `collection-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    } while (this.personalCollections().some((collection) => collection.id === id));
    this.update({
      ...this.state(),
      collections: [...this.personalCollections(), { id, ...clean }],
    });
    return id;
  }

  updateCollection(id: string, draft: CollectionDraft): boolean {
    const clean = this.cleanDraft(draft);
    if (
      !clean ||
      !this.ready() ||
      !this.personalCollections().some((collection) => collection.id === id)
    )
      return false;
    this.update({
      ...this.state(),
      collections: this.personalCollections().map((collection) =>
        collection.id === id ? { id, ...clean } : collection,
      ),
    });
    return true;
  }

  deleteCollection(id: string): void {
    if (!this.ready() || !this.personalCollections().some((collection) => collection.id === id))
      return;
    this.update({
      ...this.state(),
      collections: this.personalCollections().filter((collection) => collection.id !== id),
    });
  }

  private progressFor(birdIds: readonly string[]): CollectionProgress {
    const total = birdIds.length;
    const discovered = birdIds.filter((id) => this.isDiscovered(id)).length;
    return {
      total,
      discovered,
      pending: total - discovered,
      percentage: total ? Math.round((discovered * 100) / total) : 0,
    };
  }

  private cleanDraft(draft: CollectionDraft): CollectionDraft | null {
    const name = draft.name.trim();
    const description = draft.description.trim();
    if (
      !name ||
      name.length > COLLECTION_NAME_MAX ||
      description.length > COLLECTION_DESCRIPTION_MAX
    )
      return null;
    const known = new Set(this.birds().map((bird) => bird.id));
    return {
      name,
      description,
      birdIds: [...new Set(draft.birdIds)].filter((id) => known.has(id)),
    };
  }

  private update(state: CollectionSnapshot): Promise<boolean> {
    this.state.set(state);
    if (this.sourceUnavailable) return Promise.resolve(false);
    this.lastWrite = new Promise((resolve) => this.writes.next({ state, resolve }));
    return this.lastWrite;
  }
}
