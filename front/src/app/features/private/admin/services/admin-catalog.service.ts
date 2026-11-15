import { Injectable, computed, inject } from '@angular/core';
import { BirdDraft } from '../../../../shared/catalog/models/catalog-overlay';
import { CatalogStore } from '../../../../shared/catalog/services/catalog-store';
import { BIRDS } from '../../../../shared/catalog/data/birds.mock';
import { Bird } from '../../../../shared/catalog/models/bird';
@Injectable({ providedIn: 'root' })
export class AdminCatalogService {
  readonly photoReferences = BIRDS;
  private readonly store = inject(CatalogStore);
  readonly entries = computed(() => this.store.entries().filter((entry) => !entry.deleted));
  readonly visibleCount = computed(() => this.entries().filter((entry) => entry.visible).length);
  readonly families = computed(() =>
    [...new Set(this.entries().map((entry) => entry.bird.family))].sort((a, b) =>
      a.localeCompare(b, 'es'),
    ),
  );
  async save(draft: BirdDraft, editingId?: string, expectedBird?: Bird): Promise<string> {
    return this.store.saveBird(draft, editingId, expectedBird);
  }
  async setVisibility(id: string, visible: boolean): Promise<void> {
    this.store.setVisibility(id, visible);
  }
  async remove(id: string): Promise<void> {
    this.store.removeCreated(id);
  }
}
