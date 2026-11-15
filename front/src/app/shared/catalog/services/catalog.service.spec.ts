import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { CatalogService } from './catalog.service';

describe('CatalogService', () => {
  let service: CatalogService;
  beforeEach(() => {
    service = TestBed.inject(CatalogService);
  });

  it('provides exactly the 12 requested species with stable unique IDs', async () => {
    const birds = await firstValueFrom(service.search());
    expect(birds).toHaveLength(12);
    expect(new Set(birds.map((bird) => bird.id)).size).toBe(12);
    expect(birds.map((bird) => bird.scientificName)).toEqual([
      'Vultur gryphus',
      'Vanellus chilensis',
      'Zonotrichia capensis',
      'Tachuris rubrigastra',
      'Scelorchilus rubecula',
      'Campephilus magellanicus',
      'Phoenicopterus chilensis',
      'Spheniscus humboldti',
      'Megaceryle torquata',
      'Curaeus curaeus',
      'Sephanoides sephaniodes',
      'Theristicus melanopis',
    ]);
  });

  it('returns the same species by stable ID and undefined for an unknown species', async () => {
    expect((await firstValueFrom(service.findById('chucao')))?.scientificName).toBe(
      'Scelorchilus rubecula',
    );
    expect(await firstValueFrom(service.findById('no-existe'))).toBeUndefined();
  });

  it('exposes filtered queries through the service boundary', async () => {
    const birds = await firstValueFrom(
      service.search({
        q: 'TACHURIS',
        region: 'CL-RM',
        habitat: 'humedales',
        family: 'Tyrannidae',
      }),
    );
    expect(birds.map((bird) => bird.id)).toEqual(['siete-colores']);
    expect(await firstValueFrom(service.search())).toHaveLength(12);
  });

  it('has consistent references for geography, habitats and image attribution', async () => {
    const options = await firstValueFrom(service.getOptions());
    expect(options.countries).toEqual([{ id: 'CL', name: 'Chile' }]);
    expect(options.regions).toHaveLength(16);
    expect(new Set(options.regions.map((region) => region.id)).size).toBe(16);
    expect(options.families).toHaveLength(12);
    const birds = await firstValueFrom(service.search());
    for (const bird of birds) {
      expect(bird.description.length).toBeGreaterThan(30);
      expect(bird.habitatIds.length).toBeGreaterThan(0);
      expect(bird.locations.length).toBeGreaterThan(0);
      expect(options.families).toContain(bird.family);
      for (const id of bird.habitatIds)
        expect(options.habitats.some((habitat) => habitat.id === id)).toBe(true);
      for (const location of bird.locations) {
        expect(
          options.regions.some(
            (region) => region.id === location.regionId && region.countryId === location.countryId,
          ),
        ).toBe(true);
      }
      expect(bird.photo?.src).toMatch(/^\/images\/birds\/[a-z-]+\.jpg$/);
      expect(bird.photo?.author).toBeTruthy();
      expect(bird.photo?.sourceUrl).toMatch(/^https:\/\/commons.wikimedia.org\//);
      expect(bird.photo?.licenseUrl).toMatch(/^https:\/\/creativecommons.org\//);
      expect(bird.conservation).toBeUndefined();
    }
  });
});
