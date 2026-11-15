import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import {
  COLLECTION_STORAGE,
  CollectionService,
} from '../../collection/services/collection.service';
import {
  PHOTO_STORAGE,
  LocalSightingRepository,
} from '../../sightings/storage/local-sighting-repository';
import { SightingsService } from '../../sightings/services/sightings.service';
import { EMPTY_COLLECTION_SNAPSHOT } from '../../collection/models/collection';
import { PersonalDataService } from './personal-data.service';

describe('Explicit personal-data erasure', () => {
  let data: Map<string, string>, blobs: Map<string, Blob>;
  let storage: {
    getItem: ReturnType<typeof vi.fn>;
    setItem: ReturnType<typeof vi.fn>;
    removeItem: ReturnType<typeof vi.fn>;
  };
  let photos: {
    put: ReturnType<typeof vi.fn>;
    get: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    listIds: ReturnType<typeof vi.fn>;
    clearPersonalPhotos: ReturnType<typeof vi.fn>;
  };
  beforeEach(() => {
    data = new Map([
      [
        'birdex.collections.v1',
        JSON.stringify({
          version: 1,
          discoveredBirdIds: ['chincol'],
          collections: [{ id: 'one', name: 'Favoritas', description: '', birdIds: ['chucao'] }],
        }),
      ],
      [
        'birdex.sightings.v1',
        JSON.stringify({
          version: 1,
          revision: 1,
          pendingPhotoDeletes: [],
          sightings: [
            {
              id: 'one',
              birdId: 'chucao',
              observedOn: '2020-01-01',
              comments: '',
              photoId: 'photo',
              location: null,
              visibility: 'personal',
              revision: 1,
            },
          ],
        }),
      ],
      ['birdex.preferences.v1', '{"version":1,"defaultRegionId":"CL-LL"}'],
      ['birdex.other-application', 'preserved'],
      ['unrelated', 'preserved'],
    ]);
    blobs = new Map([['photo', new Blob(['test'], { type: 'image/png' })]]);
    storage = {
      getItem: vi.fn((key: string) => data.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => {
        data.set(key, value);
      }),
      removeItem: vi.fn((key: string) => {
        data.delete(key);
      }),
    };
    photos = {
      put: vi.fn(async (id: string, blob: Blob) => {
        blobs.set(id, blob);
      }),
      get: vi.fn(async (id: string) => blobs.get(id)),
      delete: vi.fn(async (id: string) => {
        blobs.delete(id);
      }),
      listIds: vi.fn(async () => [...blobs.keys()]),
      clearPersonalPhotos: vi.fn(async () => {
        blobs.clear();
      }),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: DOCUMENT, useValue: { defaultView: { localStorage: storage, navigator: {} } } },
        { provide: PHOTO_STORAGE, useValue: photos },
      ],
    });
  });
  async function ready() {
    TestBed.inject(CollectionService);
    await TestBed.inject(SightingsService).ready;
  }
  it('does nothing on service creation and erases only the personal domains on explicit action', async () => {
    const service = TestBed.inject(PersonalDataService);
    await ready();
    expect(storage.removeItem).not.toHaveBeenCalled();
    expect(photos.clearPersonalPhotos).not.toHaveBeenCalled();
    const result = await service.erase();
    expect(result).toEqual({
      collectionsDeleted: true,
      sightingsDeleted: true,
      photosDeleted: true,
      complete: true,
    });
    expect([...data.keys()].sort()).toEqual([
      'birdex.other-application',
      'birdex.preferences.v1',
      'unrelated',
    ]);
    expect(blobs.size).toBe(0);
    expect(TestBed.inject(CollectionService).progress().discovered).toBe(0);
    expect(TestBed.inject(CollectionService).personalCollections()).toEqual([]);
    expect(TestBed.inject(SightingsService).records()).toEqual([]);
    expect(data.get('birdex.preferences.v1')).toBe('{"version":1,"defaultRegionId":"CL-LL"}');
    expect(service.busy()).toBe(false);
  });
  it('retains associated photos when metadata cannot be removed, reports partial erasure and retries', async () => {
    const service = TestBed.inject(PersonalDataService);
    await ready();
    const remove = (key: string) => {
      data.delete(key);
    };
    storage.removeItem.mockImplementation((key: string) => {
      if (key === 'birdex.sightings.v1') throw new Error('blocked');
      remove(key);
    });
    expect(await service.erase()).toEqual({
      collectionsDeleted: true,
      sightingsDeleted: false,
      photosDeleted: false,
      complete: false,
    });
    expect(photos.clearPersonalPhotos).not.toHaveBeenCalled();
    expect(blobs.has('photo')).toBe(true);
    expect(TestBed.inject(SightingsService).records()).toHaveLength(1);
    storage.removeItem.mockImplementation(remove);
    expect((await service.erase()).complete).toBe(true);
    expect(blobs.size).toBe(0);
  });
  it('reports a photo-store failure without restoring deleted sightings or claiming full success', async () => {
    const service = TestBed.inject(PersonalDataService);
    await ready();
    photos.clearPersonalPhotos.mockRejectedValueOnce(new Error('IDB blocked'));
    expect(await service.erase()).toEqual({
      collectionsDeleted: true,
      sightingsDeleted: true,
      photosDeleted: false,
      complete: false,
    });
    expect(data.has('birdex.sightings.v1')).toBe(false);
    expect(blobs.size).toBe(1);
    expect(TestBed.inject(SightingsService).records()).toEqual([]);
    expect(TestBed.inject(SightingsService).cleanupPending()).toBe(true);
    expect((await service.erase()).complete).toBe(true);
    expect(blobs.size).toBe(0);
  });
  it('reports blocked collection removal and updates its memory only after a confirmed removal', async () => {
    const service = TestBed.inject(PersonalDataService);
    await ready();
    storage.removeItem.mockImplementationOnce(() => {
      throw new Error('blocked');
    });
    expect((await service.erase()).collectionsDeleted).toBe(false);
    expect(TestBed.inject(CollectionService).personalCollections()).toHaveLength(1);
    expect(data.has('birdex.collections.v1')).toBe(true);
    expect((await service.erase()).complete).toBe(true);
    expect(TestBed.inject(CollectionService).personalCollections()).toEqual([]);
  });
  it('serializes erasure behind pending photo writes so they cannot restore erased data afterward', async () => {
    const repository = TestBed.inject(LocalSightingRepository);
    const saved = repository.save(
      { birdId: 'chincol', observedOn: '2020-01-02', comments: '', location: null },
      { kind: 'replace', blob: new Blob(['photo'], { type: 'image/png' }) },
    );
    const removed = repository.erasePersonalData();
    await saved;
    await removed;
    expect(data.has('birdex.sightings.v1')).toBe(false);
    expect(blobs.size).toBe(0);
  });
  it('waits for queued collection writes before removing their key', async () => {
    const write = new Subject<boolean>(),
      remove = vi.fn(() => of(true));
    TestBed.overrideProvider(COLLECTION_STORAGE, {
      useValue: {
        load: () => of({ state: EMPTY_COLLECTION_SNAPSHOT, issue: null }),
        save: () => write,
        removePersonalData: remove,
      },
    });
    const collection = TestBed.inject(CollectionService);
    await TestBed.inject(SightingsService).ready;
    collection.setDiscovered('chincol', true);
    const clearing = collection.erasePersonalData();
    expect(remove).not.toHaveBeenCalled();
    write.next(true);
    write.complete();
    expect(await clearing).toBe(true);
    expect(remove).toHaveBeenCalledOnce();
    expect(collection.progress().discovered).toBe(1); // El Chucao previo sigue descubierto por su avistamiento.
    expect(collection.isManuallyDiscovered('chincol')).toBe(false);
  });
  it('can explicitly erase corrupt metadata and its photos without requiring a recovery write', async () => {
    data.set('birdex.sightings.v1', '{broken');
    const service = TestBed.inject(PersonalDataService);
    await ready();
    expect(TestBed.inject(SightingsService).issue()).toBe('invalid');
    expect((await service.erase()).complete).toBe(true);
    expect(data.has('birdex.sightings.v1')).toBe(false);
    expect(blobs.size).toBe(0);
    expect(TestBed.inject(SightingsService).issue()).toBeNull();
  });
  it('does not claim success or erase associated photos if metadata removal silently fails', async () => {
    const service = TestBed.inject(PersonalDataService);
    await ready();
    storage.removeItem.mockImplementation((key: string) => {
      if (key !== 'birdex.sightings.v1') data.delete(key);
    });
    expect(await service.erase()).toEqual({
      collectionsDeleted: true,
      sightingsDeleted: false,
      photosDeleted: false,
      complete: false,
    });
    expect(photos.clearPersonalPhotos).not.toHaveBeenCalled();
    expect(blobs.size).toBe(1);
  });
  it('rejects a duplicate erasure while the confirmed operation is running', async () => {
    const service = TestBed.inject(PersonalDataService);
    await ready();
    const first = service.erase();
    await expect(service.erase()).rejects.toThrow('ya está en curso');
    expect((await first).complete).toBe(true);
    expect(photos.clearPersonalPhotos).toHaveBeenCalledOnce();
  });
});
