import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { BIRDS } from '../data/birds.mock';
import { CHILE_REGIONS, COUNTRIES } from '../data/geography.mock';
import { HABITATS } from '../data/habitats.mock';
import { Bird } from '../models/bird';
import { CatalogFilters, CatalogOptions } from '../models/catalog';
import { filterBirds } from './catalog-filter';

/** Frontera de consulta: sustituir of(...) por HttpClient cuando exista la API. */
@Injectable({ providedIn: 'root' })
export class CatalogService {
  search(filters: Partial<CatalogFilters> = {}): Observable<readonly Bird[]> {
    return of(filterBirds(BIRDS, filters));
  }

  findById(id: string): Observable<Bird | undefined> {
    return of(BIRDS.find((bird) => bird.id === id));
  }

  getOptions(): Observable<CatalogOptions> {
    return of({
      countries: COUNTRIES,
      regions: CHILE_REGIONS,
      habitats: HABITATS,
      families: [...new Set(BIRDS.map((bird) => bird.family))].sort((a, b) => a.localeCompare(b)),
    });
  }
}
