import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { CatalogService } from '../../../../shared/catalog/services/catalog.service';
import { ExplorationService } from './exploration.service';
import { RegionBoundaries } from '../models/exploration';

export const SANTIAGO_BOUNDARIES: RegionBoundaries = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { countryId: 'CL', regionId: 'CL-RM' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-71, -34],
            [-70, -34],
            [-70, -33],
            [-71, -33],
            [-71, -34],
          ],
        ],
      },
    },
  ],
};

describe('ExplorationService', () => {
  let service: ExplorationService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ExplorationService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('offers unique locations in all 16 regions and all five requested categories', async () => {
    const locations = await firstValueFrom(service.getLocations());
    expect(new Set(locations.map((location) => location.id)).size).toBe(locations.length);
    expect(locations.filter((location) => location.kind === 'region')).toHaveLength(16);
    expect(new Set(locations.map((location) => location.kind)).size).toBe(5);
    const options = await firstValueFrom(TestBed.inject(CatalogService).getOptions());
    for (const location of locations) {
      expect(
        options.regions.some(
          (region) => region.id === location.regionId && region.countryId === location.countryId,
        ),
      ).toBe(true);
      expect(location.center[0]).toBeLessThan(0);
      expect(location.center[1]).toBeLessThan(0);
    }
  });

  it.each([
    ['BATUCO', 'humedal-batuco'],
    ['valparaiso', 'valparaiso'],
    ['conguillio', 'parque-conguillio'],
    ['peñuelas', 'reserva-lago-penuelas'],
  ])('searches locally without accents or case: %s', async (query, id) => {
    const locations = await firstValueFrom(service.searchLocations(query));
    expect(locations.some((location) => location.id === id)).toBe(true);
    http.expectNone(() => true);
  });

  it('returns an empty location result and reuses catalog filters without duplicating species', async () => {
    expect(await firstValueFrom(service.searchLocations('zzzzzzz'))).toEqual([]);
    const locations = await firstValueFrom(service.searchLocations('Batuco'));
    const birds = await firstValueFrom(
      service.getBirds(locations[0], { speciesId: 'siete-colores', habitatId: 'humedales' }),
    );
    expect(birds.map((bird) => bird.id)).toEqual(['siete-colores']);
    expect(birds[0]).toBe(
      await firstValueFrom(TestBed.inject(CatalogService).findById('siete-colores')),
    );
    expect(
      await firstValueFrom(
        service.getBirds(locations[0], { speciesId: 'chucao', habitatId: 'humedales' }),
      ),
    ).toEqual([]);
    expect(
      await firstValueFrom(service.getBirds(undefined, { speciesId: '', habitatId: '' })),
    ).toHaveLength(12);
  });

  it('looks up the region locally and caches only the static geometry', async () => {
    const result = firstValueFrom(service.findRegionAt([-70.66, -33.45]));
    http.expectOne('data/chile-regions.geojson').flush(SANTIAGO_BOUNDARIES);
    expect((await result)?.regionId).toBe('CL-RM');
    expect(await firstValueFrom(service.findRegionAt([2.35, 48.85]))).toBeUndefined();
    http.expectNone('data/chile-regions.geojson');
  });
});
