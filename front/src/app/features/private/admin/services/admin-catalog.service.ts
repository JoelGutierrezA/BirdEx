import { Injectable, Injector, computed, effect, inject, signal, untracked } from '@angular/core';
import {
  CatalogApiService,
  REAL_CATALOG,
  RealCatalogOptions,
} from '../../../../shared/catalog/services/catalog-api.service';
import { AuthService } from '../../../../shared/auth/auth.service';
import { BirdDraft, CatalogEntry } from '../../../../shared/catalog/models/catalog-overlay';
import { CatalogStore } from '../../../../shared/catalog/services/catalog-store';
import { BIRDS } from '../../../../shared/catalog/data/birds.mock';
import { Bird } from '../../../../shared/catalog/models/bird';
@Injectable({ providedIn: 'root' })
export class AdminCatalogService {
  private readonly injector = inject(Injector);
  private get store() {
    return this.injector.get(CatalogStore);
  }
  private readonly api = inject(CatalogApiService);
  readonly real = inject(REAL_CATALOG);
  readonly loading = signal(false);
  readonly error = signal('');
  private readonly remoteEntries = signal<readonly CatalogEntry[]>([]);
  readonly options = signal<RealCatalogOptions>({
    countries: [],
    regions: [],
    habitats: [],
    families: [],
    photos: [],
  });
  get photoReferences() {
    return this.real() ? this.options().photos : BIRDS;
  }
  readonly entries = computed(() =>
    this.real() ? this.remoteEntries() : this.store.entries().filter((entry) => !entry.deleted),
  );
  private generation = 0;
  constructor() {
    // Capture the local storage baseline before any concurrent tab can change it.
    if (!this.real()) void this.store;
    effect(() => {
      if (!this.real()) {
        ++this.generation;
        this.remoteEntries.set([]);
        this.loading.set(false);
        this.error.set('');
        return;
      }
      const auth = this.injector.get(AuthService);
      const id = auth.identity()?.id;
      if (id && auth.isAdmin()) untracked(() => void this.reload());
      else {
        ++this.generation;
        this.remoteEntries.set([]);
      }
    });
  }
  async reload(): Promise<void> {
    if (!this.real()) return;
    const generation = ++this.generation;
    this.loading.set(true);
    this.error.set('');
    this.remoteEntries.set([]);
    try {
      const [entries, options] = await Promise.all([
        this.api.listAll<CatalogEntry>(true),
        this.api.options(),
      ]);
      if (generation === this.generation && this.real()) {
        this.remoteEntries.set(entries);
        this.options.set(options);
      }
    } catch (error) {
      if (generation === this.generation)
        this.error.set(
          error instanceof Error ? error.message : 'No se pudo consultar el catálogo real.',
        );
    } finally {
      if (generation === this.generation) this.loading.set(false);
    }
  }
  readonly visibleCount = computed(() => this.entries().filter((entry) => entry.visible).length);
  readonly families = computed(() =>
    [...new Set(this.entries().map((entry) => entry.bird.family))].sort((a, b) =>
      a.localeCompare(b, 'es'),
    ),
  );
  async save(draft: BirdDraft, editingId?: string, expectedBird?: Bird): Promise<string> {
    if (this.real()) {
      const payload = {
        ...draft,
        ...(editingId ? { expectedUpdatedAt: expectedBird?.updatedAt } : {}),
      };
      const entry = await this.api.admin<CatalogEntry>(
        editingId ? `/${encodeURIComponent(editingId)}` : '',
        editingId ? 'PATCH' : 'POST',
        payload,
      );
      await this.reload();
      this.api.invalidate();
      return entry.bird.id;
    }
    return this.store.saveBird(draft, editingId, expectedBird);
  }
  async setVisibility(id: string, visible: boolean): Promise<void> {
    if (this.real()) {
      await this.setStatus(id, visible ? 'active' : 'hidden');
      return;
    }
    this.store.setVisibility(id, visible);
  }
  async remove(id: string): Promise<void> {
    if (this.real()) {
      await this.setStatus(id, 'archived');
      return;
    }
    this.store.removeCreated(id);
  }
  async setStatus(id: string, status: 'active' | 'hidden' | 'archived'): Promise<void> {
    if (!this.real()) {
      if (status === 'archived') this.store.removeCreated(id);
      else this.store.setVisibility(id, status === 'active');
      return;
    }
    await this.api.admin(`/${encodeURIComponent(id)}/status`, 'PATCH', { status });
    await this.reload();
    this.api.invalidate();
  }
}
