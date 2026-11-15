import { Injectable, computed, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { CatalogStore } from './catalog-store';
import { CHILE_REGIONS, COUNTRIES } from '../data/geography.mock';
import { HABITATS } from '../data/habitats.mock';
import { Bird } from '../models/bird';
import { CatalogFilters, CatalogOptions } from '../models/catalog';
import { filterBirds } from './catalog-filter';

/** Consulta reactiva central; conserva las fichas históricas al cambiar la visibilidad. */
@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly store = inject(CatalogStore);
  readonly storageNotice = computed(() =>
    this.store.issue() === 'corrupt'
      ? 'Los cambios locales del catálogo están dañados. Se conserva la última vista válida; no sobrescribimos los cambios ni tus referencias personales.'
      : this.store.issue()
        ? 'No pudimos leer los cambios locales del catálogo. Se conserva la última vista válida. Revisa el almacenamiento y reintenta.'
        : '',
  );
  reload(): void {
    this.store.reload();
  }
  isVisible(id: string): boolean {
    return this.store
      .entries()
      .some((entry) => entry.bird.id === id && entry.visible && !entry.deleted);
  }
  /** Incluye fichas archivadas: sus IDs siguen siendo válidos para el historial personal. */
  allBirds(): Observable<readonly Bird[]> {
    return this.store.entries$.pipe(map((entries) => entries.map((entry) => entry.bird)));
  }
  search(filters: Partial<CatalogFilters> = {}): Observable<readonly Bird[]> {
    return this.store.entries$.pipe(
      map((entries) =>
        filterBirds(
          entries.filter((entry) => entry.visible && !entry.deleted).map((entry) => entry.bird),
          filters,
        ),
      ),
    );
  }

  findById(id: string): Observable<Bird | undefined> {
    return this.allBirds().pipe(map((birds) => birds.find((bird) => bird.id === id)));
  }

  getOptions(): Observable<CatalogOptions> {
    return this.search().pipe(
      map((birds) => ({
        countries: COUNTRIES,
        regions: CHILE_REGIONS,
        habitats: HABITATS,
        families: [...new Set(birds.map((bird) => bird.family))].sort((a, b) => a.localeCompare(b)),
      })),
    );
  }
}
