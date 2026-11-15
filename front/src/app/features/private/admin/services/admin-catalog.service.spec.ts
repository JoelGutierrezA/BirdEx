import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { BIRDS } from '../../../../shared/catalog/data/birds.mock';
import {
  BirdDraft,
  draftFromBird,
  validateCatalogSnapshot,
} from '../../../../shared/catalog/models/catalog-overlay';
import { CatalogService } from '../../../../shared/catalog/services/catalog.service';
import { CATALOG_STORAGE_KEY } from '../../../../shared/catalog/storage/local-catalog-storage';
import { CollectionService } from '../../collection/services/collection.service';
import { SIGHTING_REPOSITORY, SightingsService } from '../../sightings/services/sightings.service';
import { AdminCatalogService } from './admin-catalog.service';

const draft = (): BirdDraft => ({
  id: 'ave-demo-ensayo',
  commonName: 'Ave de ensayo',
  scientificName: 'Demonstratio localis',
  family: 'Demoidae',
  description: 'Especie ficticia para la demostración administrativa.',
  habitatIds: ['humedales'],
  regionIds: ['CL-RM'],
  photoReferenceId: 'chucao',
});
describe('Administrative catalog and personal-reference integrity', () => {
  let data: Map<string, string>, readBlocked: boolean, writeBlocked: boolean;
  let writes: ReturnType<typeof vi.fn>;
  const collection = JSON.stringify({
    version: 1,
    discoveredBirdIds: ['chucao', 'ave-demo-ensayo'],
    collections: [
      {
        id: 'previous',
        name: 'Favoritas',
        description: 'Conservar',
        birdIds: ['chucao', 'ave-demo-ensayo'],
      },
    ],
  });
  const record = {
    id: 'previous',
    birdId: 'chucao',
    observedOn: '2020-01-01',
    comments: 'Histórico',
    photoId: null,
    location: null,
    revision: 1,
    visibility: 'personal' as const,
  };
  function configure() {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: DOCUMENT,
          useValue: {
            defaultView: {
              localStorage: {
                getItem: (key: string) => {
                  if (readBlocked) throw new Error('blocked');
                  return data.get(key) ?? null;
                },
                setItem: writes,
              },
              navigator: {},
            },
          },
        },
        {
          provide: SIGHTING_REPOSITORY,
          useValue: {
            load: async () => ({ sightings: [record], issue: null, cleanupPending: false }),
            getPhoto: async () => undefined,
          },
        },
      ],
    });
  }
  beforeEach(() => {
    readBlocked = false;
    writeBlocked = false;
    data = new Map([
      ['birdex.collections.v1', collection],
      [
        'birdex.sightings.v1',
        JSON.stringify({ version: 1, revision: 1, sightings: [record], pendingPhotoDeletes: [] }),
      ],
      ['birdex.preferences.v1', '{"version":1,"defaultRegionId":"CL-LL"}'],
      ['unrelated', 'preserved'],
    ]);
    writes = vi.fn((key: string, value: string) => {
      if (writeBlocked) throw new DOMException('Full', 'QuotaExceededError');
      data.set(key, value);
    });
    configure();
  });

  it('starts with the 12 originals and never writes on reading or changes base fixtures', async () => {
    const before = JSON.stringify(BIRDS),
      admin = TestBed.inject(AdminCatalogService),
      catalog = TestBed.inject(CatalogService);
    expect(admin.entries()).toHaveLength(12);
    expect(admin.entries().every((entry) => entry.original)).toBe(true);
    expect(await firstValueFrom(catalog.search())).toEqual(BIRDS);
    expect(writes).not.toHaveBeenCalled();
    expect(JSON.stringify(BIRDS)).toBe(before);
  });
  it('creates a species and updates queries, options and details through CatalogService', async () => {
    const admin = TestBed.inject(AdminCatalogService),
      catalog = TestBed.inject(CatalogService);
    expect(await admin.save(draft())).toBe('ave-demo-ensayo');
    expect(admin.visibleCount()).toBe(13);
    expect(
      await firstValueFrom(
        catalog.search({
          q: 'DEMONSTRATIO',
          region: 'CL-RM',
          family: 'Demoidae',
          habitat: 'humedales',
        }),
      ),
    ).toHaveLength(1);
    expect((await firstValueFrom(catalog.findById('ave-demo-ensayo')))?.photo).toEqual(
      BIRDS.find((bird) => bird.id === 'chucao')!.photo,
    );
    expect((await firstValueFrom(catalog.getOptions())).families).toContain('Demoidae');
    expect(writes.mock.calls.every((call) => call[0] === CATALOG_STORAGE_KEY)).toBe(true);
  });
  it('edits an original without changing its ID or the original mock files', async () => {
    const original = BIRDS.find((bird) => bird.id === 'chucao')!,
      before = JSON.stringify(original),
      admin = TestBed.inject(AdminCatalogService);
    await admin.save(
      { ...draftFromBird(original), commonName: 'Chucao editado', family: 'Familia de ejemplo' },
      'chucao',
      original,
    );
    expect(
      (await firstValueFrom(TestBed.inject(CatalogService).findById('chucao')))?.commonName,
    ).toBe('Chucao editado');
    expect(JSON.stringify(original)).toBe(before);
    expect(admin.entries()).toHaveLength(12);
    await expect(
      admin.save({ ...draftFromBird(original), id: 'changed-id' }, 'chucao'),
    ).rejects.toThrow('identificador');
  });
  it('hides and restores originals, which cannot be deleted and keep historical detail queries', async () => {
    const admin = TestBed.inject(AdminCatalogService),
      catalog = TestBed.inject(CatalogService);
    await admin.setVisibility('chucao', false);
    expect((await firstValueFrom(catalog.search())).some((bird) => bird.id === 'chucao')).toBe(
      false,
    );
    expect((await firstValueFrom(catalog.findById('chucao')))?.id).toBe('chucao');
    await expect(admin.remove('chucao')).rejects.toThrow('originales');
    expect(admin.entries()).toHaveLength(12);
    await admin.setVisibility('chucao', true);
    expect((await firstValueFrom(catalog.search())).some((bird) => bird.id === 'chucao')).toBe(
      true,
    );
  });
  it('deletes only created entries from administration and reserves their stable IDs for history', async () => {
    const admin = TestBed.inject(AdminCatalogService),
      catalog = TestBed.inject(CatalogService);
    await admin.save(draft());
    await admin.remove(draft().id);
    expect(admin.entries()).toHaveLength(12);
    expect(await firstValueFrom(catalog.search())).toHaveLength(12);
    expect((await firstValueFrom(catalog.findById(draft().id)))?.commonName).toBe(
      draft().commonName,
    );
    await expect(admin.save(draft())).rejects.toThrow('reservado');
    await expect(admin.setVisibility(draft().id, true)).rejects.toThrow('No encontramos');
  });
  it('restores creations, edits, visibility and archived entries after reloading the service', async () => {
    const admin = TestBed.inject(AdminCatalogService);
    await admin.save(draft());
    await admin.setVisibility('chucao', false);
    await admin.remove(draft().id);
    TestBed.resetTestingModule();
    configure();
    const restored = TestBed.inject(AdminCatalogService);
    expect(restored.visibleCount()).toBe(11);
    expect((await firstValueFrom(TestBed.inject(CatalogService).findById(draft().id)))?.id).toBe(
      draft().id,
    );
    await expect(restored.save(draft())).rejects.toThrow('reservado');
  });
  it.each([
    { id: 'UPPER' },
    { id: 'bad/id' },
    { id: '' },
    { commonName: '   ' },
    { scientificName: '' },
    { family: '' },
    { description: '' },
    { habitatIds: [] },
    { habitatIds: ['unknown'] },
    { regionIds: [] },
    { regionIds: ['CL-XX'] },
    { photoReferenceId: 'unknown' },
    { commonName: 'x'.repeat(121) },
  ])('rejects invalid draft values without writing: %o', async (change) => {
    await expect(
      TestBed.inject(AdminCatalogService).save({ ...draft(), ...change } as BirdDraft),
    ).rejects.toThrow();
    expect(writes).not.toHaveBeenCalled();
  });
  it('rejects duplicate IDs including the original catalogue', async () => {
    const admin = TestBed.inject(AdminCatalogService);
    await expect(admin.save({ ...draft(), id: 'chucao' })).rejects.toThrow('ya existe');
    await admin.save(draft());
    await expect(admin.save(draft())).rejects.toThrow('ya existe');
  });
  it.each(['{broken', 'null', '[]', '{"version":2,"changes":[]}', '{"version":1,"changes":[{}]}'])(
    'keeps malformed storage untouched and read-only until a successful explicit read: %s',
    async (raw) => {
      data.set(CATALOG_STORAGE_KEY, raw);
      const admin = TestBed.inject(AdminCatalogService),
        catalog = TestBed.inject(CatalogService);
      expect(await firstValueFrom(catalog.search())).toHaveLength(12);
      expect(catalog.storageNotice()).toContain('dañados');
      await expect(admin.save(draft())).rejects.toThrow('No se puede guardar');
      expect(data.get(CATALOG_STORAGE_KEY)).toBe(raw);
      expect(writes).not.toHaveBeenCalled();
      data.delete(CATALOG_STORAGE_KEY);
      catalog.reload();
      expect(catalog.storageNotice()).toBe('');
      await admin.save(draft());
      expect(admin.visibleCount()).toBe(13);
    },
  );
  it('rejects forged original deletion and unknown photo references in recovered data', () => {
    expect(() =>
      validateCatalogSnapshot({
        version: 1,
        changes: [{ bird: BIRDS[0], visible: false, deleted: true }],
      }),
    ).toThrow('original');
    expect(() =>
      validateCatalogSnapshot({
        version: 1,
        changes: [
          {
            bird: { ...BIRDS[0], photo: { src: 'https://invalid.example/image.jpg' } },
            visible: true,
            deleted: false,
          },
        ],
      }),
    ).toThrow('visual');
  });
  it('handles blocked reads without overwriting saved data', async () => {
    readBlocked = true;
    const admin = TestBed.inject(AdminCatalogService),
      catalog = TestBed.inject(CatalogService);
    expect(await firstValueFrom(catalog.search())).toHaveLength(12);
    expect(catalog.storageNotice()).toContain('No pudimos leer');
    await expect(admin.save(draft())).rejects.toThrow('No se puede guardar');
    expect(writes).not.toHaveBeenCalled();
    readBlocked = false;
    catalog.reload();
    await admin.save(draft());
    expect(admin.visibleCount()).toBe(13);
  });
  it('does not publish an unsaved change when quota or storage writes fail', async () => {
    const admin = TestBed.inject(AdminCatalogService),
      catalog = TestBed.inject(CatalogService);
    writeBlocked = true;
    await expect(admin.save(draft())).rejects.toThrow('No pudimos guardar');
    expect(admin.entries()).toHaveLength(12);
    expect(await firstValueFrom(catalog.findById(draft().id))).toBeUndefined();
    expect(data.has(CATALOG_STORAGE_KEY)).toBe(false);
    writeBlocked = false;
    await admin.save(draft());
    expect(admin.entries()).toHaveLength(13);
  });
  it('rejects stale writes and reloads changes made by another writer', async () => {
    const admin = TestBed.inject(AdminCatalogService),
      catalog = TestBed.inject(CatalogService);
    data.set(CATALOG_STORAGE_KEY, JSON.stringify({ version: 1, changes: [] }));
    await expect(admin.save(draft())).rejects.toThrow('otra pestaña');
    catalog.reload();
    await admin.save(draft());
    expect(admin.entries()).toHaveLength(13);
  });
  it('preserves an in-progress editor baseline rather than silently overwriting a newer edit', async () => {
    const admin = TestBed.inject(AdminCatalogService),
      original = BIRDS[0];
    await admin.save(
      { ...draftFromBird(original), commonName: 'Primera edición' },
      original.id,
      original,
    );
    await expect(
      admin.save(
        { ...draftFromBird(original), commonName: 'Edición antigua' },
        original.id,
        original,
      ),
    ).rejects.toThrow('cambió');
    expect(
      (await firstValueFrom(TestBed.inject(CatalogService).findById(original.id)))?.commonName,
    ).toBe('Primera edición');
  });
  it('accepts an unchanged editor baseline after serialization changes object property order', async () => {
    const admin = TestBed.inject(AdminCatalogService),
      catalog = TestBed.inject(CatalogService);
    await admin.setVisibility('chucao', false);
    const baseline = admin.entries().find((entry) => entry.bird.id === 'chucao')!.bird;
    catalog.reload();
    await expect(
      admin.save(
        {
          ...draftFromBird(baseline),
          description: 'Descripción actualizada sin conflicto ficticio.',
        },
        'chucao',
        baseline,
      ),
    ).resolves.toBe('chucao');
    expect((await firstValueFrom(catalog.findById('chucao')))?.description).toContain(
      'sin conflicto ficticio',
    );
  });
  it('updates collection availability while preserving every personal byte and historical reference', async () => {
    const admin = TestBed.inject(AdminCatalogService);
    await admin.save(draft());
    const personal = TestBed.inject(CollectionService),
      sightings = TestBed.inject(SightingsService);
    await sightings.ready;
    const before = [...data].filter(([key]) => key !== CATALOG_STORAGE_KEY);
    writes.mockClear();
    expect(personal.isDiscovered(draft().id)).toBe(true);
    expect(personal.progress().discovered).toBe(2);
    await admin.setVisibility('chucao', false);
    await admin.remove(draft().id);
    expect(personal.isDiscovered('chucao')).toBe(true);
    expect(personal.isDiscovered(draft().id)).toBe(true);
    expect(
      personal.collections().find((view) => view.id === 'custom:previous')?.progress,
    ).toMatchObject({ total: 2, discovered: 2 });
    expect(personal.birds().some((bird) => bird.id === draft().id)).toBe(true);
    expect(sightings.records()).toEqual([record]);
    expect([...data].filter(([key]) => key !== CATALOG_STORAGE_KEY)).toEqual(before);
    expect(writes.mock.calls.every((call) => call[0] === CATALOG_STORAGE_KEY)).toBe(true);
  });
});
