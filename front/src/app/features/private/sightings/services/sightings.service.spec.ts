import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import {
  PreferencesService,
  PREFERENCES_STORAGE,
} from '../../settings/services/preferences.service';
import { DEFAULT_PREFERENCES } from '../../settings/models/preferences';
import {
  COLLECTION_STORAGE,
  CollectionService,
} from '../../collection/services/collection.service';
import { PersonalSighting, PhotoChange, SightingDraft } from '../models/sighting';
import { SightingLoadResult, SightingRepository } from '../storage/sighting-repository';
import { SIGHTING_REPOSITORY, SightingsService } from './sightings.service';

describe('Sightings and existing collection integration', () => {
  let records: PersonalSighting[];
  let repository: {
    [K in keyof SightingRepository]: ReturnType<typeof vi.fn<SightingRepository[K]>>;
  };
  let collectionStorage: { load: ReturnType<typeof vi.fn>; save: ReturnType<typeof vi.fn> };
  let nextId: number;
  const draft: SightingDraft = {
    birdId: 'chucao',
    observedOn: '2020-01-01',
    comments: '',
    location: null,
  };
  const result = (): SightingLoadResult => ({
    sightings: [...records],
    issue: null,
    cleanupPending: false,
  });
  beforeEach(() => {
    records = [];
    nextId = 0;
    repository = {
      load: vi.fn(async () => result()),
      save: vi.fn(async (input: SightingDraft, _photo: PhotoChange, id?: string) => {
        const current = records.find((record) => record.id === id);
        const record: PersonalSighting = {
          ...input,
          id: id ?? `s${++nextId}`,
          revision: (current?.revision ?? 0) + 1,
          photoId: null,
          visibility: input.visibility ?? 'private',
        };
        records = current
          ? records.map((entry) => (entry.id === id ? record : entry))
          : [...records, record];
        return { ...result(), id: record.id };
      }),
      remove: vi.fn(async (id: string) => {
        records = records.filter((record) => record.id !== id);
        return result();
      }),
      recover: vi.fn(async () => result()),
      getPhoto: vi.fn(async () => undefined),
      erasePersonalData: vi.fn(async () => {
        records = [];
        return { ...result(), photosDeleted: true };
      }),
    };
    collectionStorage = {
      load: vi.fn(() =>
        of({
          issue: null,
          state: {
            version: 1,
            discoveredBirdIds: ['chincol'],
            collections: [
              {
                id: 'legacy',
                name: 'Mi lista anterior',
                description: 'Conservar',
                birdIds: ['chucao', 'chincol'],
              },
            ],
          },
        }),
      ),
      save: vi.fn(() => of(true)),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: SIGHTING_REPOSITORY, useValue: repository },
        { provide: COLLECTION_STORAGE, useValue: collectionStorage },
      ],
    });
  });

  it('recomputes safe community candidates without changing sightings or collections', async () => {
    TestBed.overrideProvider(PREFERENCES_STORAGE, {
      useValue: {
        load: () => ({ preferences: DEFAULT_PREFERENCES, issue: null }),
        save: () => true,
      },
    });
    const service = TestBed.inject(SightingsService);
    const preferences = TestBed.inject(PreferencesService);
    await service.ready;
    await service.save(
      {
        ...draft,
        visibility: 'public',
        location: { latitude: -33.4567, longitude: -70.6543, name: 'Privado' },
      },
      { kind: 'keep' },
    );
    const original = structuredClone(service.records());
    expect(service.communityCandidates()).toHaveLength(0);
    preferences.setProfileVisibility('public');
    expect(service.communityCandidates()).toHaveLength(1);
    expect(service.communityCandidates()[0]).not.toHaveProperty('comments');
    preferences.setProfileVisibility('private');
    expect(service.communityCandidates()).toHaveLength(0);
    expect(service.records()).toEqual(original);
    expect(collectionStorage.save).not.toHaveBeenCalled();
  });
  it('automatically discovers once for multiple records without migrating or overwriting legacy collections', async () => {
    const sightings = TestBed.inject(SightingsService);
    await sightings.ready;
    const collection = TestBed.inject(CollectionService);
    await sightings.save(draft, { kind: 'keep' });
    await sightings.save(draft, { kind: 'keep' });
    expect(sightings.count('chucao')).toBe(2);
    expect(collection.progress().discovered).toBe(2); // Chincol manual + Chucao por registros.
    expect(collection.isManuallyDiscovered('chucao')).toBe(false);
    expect(collection.personalCollections()[0].name).toBe('Mi lista anterior');
    expect(
      collection.collections().find((view) => view.id === 'custom:legacy')?.progress.percentage,
    ).toBe(100);
    expect(collectionStorage.save).not.toHaveBeenCalled();
    collection.toggleDiscovered('chucao');
    expect(collection.isDiscovered('chucao')).toBe(true);
  });

  it('keeps a discovery with remaining records and retains the preexisting manual flag after the last deletion', async () => {
    const sightings = TestBed.inject(SightingsService);
    await sightings.ready;
    const collection = TestBed.inject(CollectionService);
    await sightings.save({ ...draft, birdId: 'chincol' }, { kind: 'keep' });
    await sightings.save({ ...draft, birdId: 'chincol' }, { kind: 'keep' });
    await sightings.remove(sightings.records()[0]);
    expect(sightings.count('chincol')).toBe(1);
    expect(collection.isDiscovered('chincol')).toBe(true);
    await sightings.remove(sightings.records()[0]);
    expect(sightings.count('chincol')).toBe(0);
    expect(collection.isDiscovered('chincol')).toBe(true);
    expect(collectionStorage.save).not.toHaveBeenCalled();
  });

  it('lets the final automatic discovery expire or explicitly persists it as manual', async () => {
    const sightings = TestBed.inject(SightingsService);
    await sightings.ready;
    const collection = TestBed.inject(CollectionService);
    await sightings.save(draft, { kind: 'keep' });
    await sightings.remove(sightings.records()[0]);
    expect(collection.isDiscovered('chucao')).toBe(false);
    await sightings.save(draft, { kind: 'keep' });
    expect(await collection.retainDiscovery('chucao')).toBe(true);
    await sightings.remove(sightings.records()[0]);
    expect(collection.isDiscovered('chucao')).toBe(true);
    expect(collectionStorage.save.mock.lastCall![0].collections[0].id).toBe('legacy');
  });

  it('rolls back an unsuccessful manual retention while preserving existing records and lists', async () => {
    const sightings = TestBed.inject(SightingsService);
    await sightings.ready;
    const collection = TestBed.inject(CollectionService);
    await sightings.save(draft, { kind: 'keep' });
    collectionStorage.save.mockReturnValue(of(false));
    expect(await collection.retainDiscovery('chucao')).toBe(false);
    expect(collection.isManuallyDiscovered('chucao')).toBe(false);
    expect(collection.isDiscovered('chucao')).toBe(true);
    expect(sightings.count('chucao')).toBe(1);
    expect(collection.personalCollections()).toHaveLength(1);
  });

  it('changes species and counters while preserving the old manual discovery', async () => {
    const sightings = TestBed.inject(SightingsService);
    await sightings.ready;
    const collection = TestBed.inject(CollectionService);
    const id = await sightings.save({ ...draft, birdId: 'chincol' }, { kind: 'keep' });
    await sightings.save(draft, { kind: 'keep' }, id, 1);
    expect(sightings.count('chincol')).toBe(0);
    expect(sightings.count('chucao')).toBe(1);
    expect(collection.isDiscovered('chincol')).toBe(true);
    expect(collection.isDiscovered('chucao')).toBe(true);
    await sightings.save({ ...draft, birdId: 'condor-andino' }, { kind: 'keep' }, id, 2);
    expect(collection.isDiscovered('chucao')).toBe(false);
    expect(collection.isDiscovered('condor-andino')).toBe(true);
  });

  it('validates dates, selected species and coordinate ranges before writing', async () => {
    const sightings = TestBed.inject(SightingsService);
    await sightings.ready;
    await expect(
      sightings.save({ ...draft, observedOn: '9999-12-31' }, { kind: 'keep' }),
    ).rejects.toThrow('fecha');
    await expect(sightings.save({ ...draft, birdId: 'unknown' }, { kind: 'keep' })).rejects.toThrow(
      'especie',
    );
    await expect(
      sightings.save(
        { ...draft, location: { latitude: 91, longitude: 0, name: '' } },
        { kind: 'keep' },
      ),
    ).rejects.toThrow('coordenadas');
    expect(repository.save).not.toHaveBeenCalled();
    await sightings.save(
      { ...draft, location: { latitude: 48.8566, longitude: 2.3522, name: 'París' } },
      { kind: 'keep' },
    );
    expect(sightings.records()[0].location?.longitude).toBe(2.3522);
  });

  it('retains committed state after a failed save and restores counts on a new load', async () => {
    const sightings = TestBed.inject(SightingsService);
    await sightings.ready;
    await sightings.save(draft, { kind: 'keep' });
    repository.save.mockRejectedValueOnce(new Error('Storage full'));
    await expect(
      sightings.save(
        { ...draft, comments: 'Failed' },
        { kind: 'keep' },
        sightings.records()[0].id,
        1,
      ),
    ).rejects.toThrow('full');
    expect(sightings.records()[0].comments).toBe('');
    expect(sightings.busy()).toBe(false);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: SIGHTING_REPOSITORY, useValue: repository }],
    });
    const restored = TestBed.inject(SightingsService);
    await restored.ready;
    expect(restored.count('chucao')).toBe(1);
  });

  it('blocks changes while corrupt data await explicit recovery', async () => {
    repository.load.mockResolvedValueOnce({
      sightings: [],
      issue: 'invalid',
      cleanupPending: false,
    });
    const sightings = TestBed.inject(SightingsService);
    await sightings.ready;
    expect(sightings.writable()).toBe(false);
    await expect(sightings.save(draft, { kind: 'keep' })).rejects.toThrow('almacenamiento');
    expect(repository.save).not.toHaveBeenCalled();
    await sightings.recover();
    expect(sightings.writable()).toBe(true);
  });
});
