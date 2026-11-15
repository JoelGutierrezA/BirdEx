import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, of, shareReplay } from 'rxjs';
import { CatalogService } from '../../../../shared/catalog/services/catalog.service';
import { normalizeSearch } from '../../../../shared/catalog/services/catalog-filter';
import { Bird } from '../../../../shared/catalog/models/bird';
import { EXPLORATION_LOCATIONS } from '../data/locations.mock';
import {
  Coordinates,
  ExplorationFilters,
  ExplorationLocation,
  LOCATION_KIND_LABELS,
  RegionBoundaries,
} from '../models/exploration';
import { containsCoordinate } from './region-geometry';

@Injectable({ providedIn: 'root' })
export class ExplorationService {
  private readonly catalog = inject(CatalogService);
  private readonly http = inject(HttpClient);
  private readonly boundaries$ = this.http
    .get<RegionBoundaries>('data/chile-regions.geojson')
    .pipe(shareReplay({ bufferSize: 1, refCount: false }));

  getLocations(): Observable<readonly ExplorationLocation[]> {
    return of(EXPLORATION_LOCATIONS);
  }

  searchLocations(query: string): Observable<readonly ExplorationLocation[]> {
    const normalized = normalizeSearch(query);
    if (!normalized) {
      const suggested = ['region-CL-RM', 'humedal-batuco', 'parque-torres-del-paine'];
      return of([
        ...suggested.flatMap((id) =>
          EXPLORATION_LOCATIONS.filter((location) => location.id === id),
        ),
        ...EXPLORATION_LOCATIONS.filter((location) => !suggested.includes(location.id)),
      ]);
    }
    return of(
      EXPLORATION_LOCATIONS.filter((location) =>
        normalizeSearch(
          `${location.name} ${LOCATION_KIND_LABELS[location.kind]} ${location.regionId}`,
        ).includes(normalized),
      ),
    );
  }

  getBirds(
    location: ExplorationLocation | undefined,
    filters: ExplorationFilters,
  ): Observable<readonly Bird[]> {
    return this.catalog
      .search({ region: location?.regionId, habitat: filters.habitatId })
      .pipe(
        map((birds) =>
          filters.speciesId ? birds.filter((bird) => bird.id === filters.speciesId) : birds,
        ),
      );
  }

  findRegionAt(coordinate: Coordinates): Observable<ExplorationLocation | undefined> {
    return this.boundaries$.pipe(
      map((data) => {
        const feature = data.features.find((feature) =>
          containsCoordinate(feature.geometry, coordinate),
        );
        return feature
          ? EXPLORATION_LOCATIONS.find(
              (location) =>
                location.kind === 'region' &&
                location.regionId === feature.properties.regionId &&
                location.countryId === feature.properties.countryId,
            )
          : undefined;
      }),
    );
  }
}
