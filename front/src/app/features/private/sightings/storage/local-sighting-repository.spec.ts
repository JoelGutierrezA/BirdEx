import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { EMPTY_SIGHTINGS, SightingDraft, SightingsSnapshot } from '../models/sighting';
import {
  LocalSightingMetadata,
  MAX_METADATA_BYTES,
  SIGHTINGS_STORAGE_KEY,
} from './local-sighting-metadata';
import { LocalSightingRepository, PHOTO_STORAGE } from './local-sighting-repository';
import { PhotoStorage } from './sighting-repository';

describe('Local sighting persistence and photo consistency', () => {
  let data: Map<string, string>, blobs: Map<string, Blob>;
  let storage: { getItem: ReturnType<typeof vi.fn>; setItem: ReturnType<typeof vi.fn> };
  let photos: { [K in keyof PhotoStorage]: ReturnType<typeof vi.fn<PhotoStorage[K]>> };
  const draft: SightingDraft = {
    birdId: 'chucao',
    observedOn: '2020-01-02',
    comments: '',
    location: null,
  };
  const blob = () => new Blob(['local photo'], { type: 'image/png' });
  const snapshot = () => JSON.parse(data.get(SIGHTINGS_STORAGE_KEY)!) as SightingsSnapshot;
  beforeEach(() => {
    data = new Map();
    blobs = new Map();
    storage = {
      getItem: vi.fn((key: string) => data.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => {
        data.set(key, value);
      }),
    };
    photos = {
      put: vi.fn(async (id: string, value: Blob) => {
        blobs.set(id, value);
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

  it('starts empty and persists minimal records without image bytes or touching collections', async () => {
    const legacy =
      '{"version":1,"discoveredBirdIds":["chincol"],"collections":[{"id":"favorites","name":"Favoritas","description":"","birdIds":["chincol","chucao"]}]}';
    data.set('birdex.collections.v1', legacy);
    const repository = TestBed.inject(LocalSightingRepository);
    expect((await repository.load()).sightings).toEqual([]);
    const saved = await repository.save(draft, { kind: 'keep' });
    expect(saved.id).toBeTruthy();
    expect(snapshot().sightings[0]).toEqual({
      ...draft,
      id: saved.id,
      visibility: 'private',
      publicLocationMode: 'approximate',
      revision: 1,
      photoId: null,
    });
    expect(photos.put).not.toHaveBeenCalled();
    expect(data.get('birdex.collections.v1')).toBe(legacy);
    expect((await repository.load()).sightings).toHaveLength(1);
  });

  it('persists visibility edits without losing original coordinates or photographs', async () => {
    const repository = TestBed.inject(LocalSightingRepository);
    const location = { latitude: -33.4567, longitude: -70.6543, name: 'Local' };
    const created = await repository.save(
      { ...draft, location },
      { kind: 'replace', blob: blob() },
    );
    const original = created.sightings[0];
    expect(original.visibility).toBe('private');
    await expect(
      repository.save({ ...draft, visibility: 'public' }, { kind: 'keep' }, created.id, 1),
    ).rejects.toThrow('ubicación');
    await repository.save(
      { ...draft, location, visibility: 'public', publicLocationMode: 'hidden' },
      { kind: 'keep' },
      created.id,
      1,
    );
    const restored = (await repository.load()).sightings[0];
    expect(restored).toMatchObject({
      location,
      visibility: 'public',
      publicLocationMode: 'hidden',
      photoId: original.photoId,
    });
    expect(await repository.getPhoto(original.photoId!)).toBeTruthy();
    await repository.save(
      { ...restored, visibility: 'private' },
      { kind: 'keep' },
      restored.id,
      restored.revision,
    );
    expect((await repository.load()).sightings[0]).toMatchObject({
      visibility: 'private',
      location,
      photoId: original.photoId,
    });
  });
  it('stores, reads, replaces and removes photos, keeping a stable record ID', async () => {
    const repository = TestBed.inject(LocalSightingRepository);
    const photo = blob();
    const created = await repository.save(draft, { kind: 'replace', blob: photo });
    const oldPhoto = created.sightings[0].photoId!;
    expect(await repository.getPhoto(oldPhoto)).toBe(photo);
    const replaced = await repository.save(
      { ...draft, comments: 'Editado' },
      { kind: 'replace', blob: blob() },
      created.id,
      1,
    );
    expect(replaced.id).toBe(created.id);
    expect(replaced.sightings[0].revision).toBe(2);
    expect(blobs.has(oldPhoto)).toBe(false);
    expect(blobs.size).toBe(1);
    const withoutPhoto = await repository.save(draft, { kind: 'remove' }, created.id, 2);
    expect(withoutPhoto.sightings[0].photoId).toBeNull();
    expect(blobs.size).toBe(0);
    await repository.remove(created.id, 3);
    expect(snapshot().sightings).toEqual([]);
    expect(snapshot().pendingPhotoDeletes).toEqual([]);
  });

  it('does not alter metadata when IndexedDB cannot save a photo', async () => {
    const repository = TestBed.inject(LocalSightingRepository);
    photos.put.mockRejectedValueOnce(new Error('QuotaExceededError'));
    await expect(repository.save(draft, { kind: 'replace', blob: blob() })).rejects.toThrow(
      'Quota',
    );
    expect(data.has(SIGHTINGS_STORAGE_KEY)).toBe(false);
    expect(blobs.size).toBe(0);
  });

  it('rolls back a new photo when metadata cannot be written and retains the previous record', async () => {
    const repository = TestBed.inject(LocalSightingRepository);
    const original = await repository.save(draft, { kind: 'replace', blob: blob() });
    const raw = data.get(SIGHTINGS_STORAGE_KEY);
    storage.setItem.mockImplementationOnce(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    await expect(
      repository.save(
        { ...draft, comments: 'Failed' },
        { kind: 'replace', blob: blob() },
        original.id,
        1,
      ),
    ).rejects.toThrow('metadatos');
    expect(data.get(SIGHTINGS_STORAGE_KEY)).toBe(raw);
    expect(blobs.size).toBe(1);
    expect(blobs.has(original.sightings[0].photoId!)).toBe(true);
  });

  it('does not delete a referenced photo when a record deletion cannot commit', async () => {
    const repository = TestBed.inject(LocalSightingRepository);
    const original = await repository.save(draft, { kind: 'replace', blob: blob() });
    storage.setItem.mockImplementationOnce(() => {
      throw new Error('blocked');
    });
    await expect(repository.remove(original.id, 1)).rejects.toThrow();
    expect(snapshot().sightings).toHaveLength(1);
    expect(blobs.has(original.sightings[0].photoId!)).toBe(true);
  });

  it('keeps failed old-photo cleanup in a durable queue and retries it on load', async () => {
    const repository = TestBed.inject(LocalSightingRepository);
    const original = await repository.save(draft, { kind: 'replace', blob: blob() });
    photos.delete.mockRejectedValueOnce(new Error('blocked'));
    const result = await repository.save(draft, { kind: 'remove' }, original.id, 1);
    expect(result.cleanupPending).toBe(true);
    expect(snapshot().pendingPhotoDeletes).toEqual([original.sightings[0].photoId]);
    expect((await repository.load()).cleanupPending).toBe(false);
    expect(blobs.size).toBe(0);
    expect(snapshot().pendingPhotoDeletes).toEqual([]);
  });

  it('recovers a photo left by an interrupted or failed rollback without removing referenced photos', async () => {
    const repository = TestBed.inject(LocalSightingRepository);
    const original = await repository.save(draft, { kind: 'replace', blob: blob() });
    storage.setItem.mockImplementationOnce(() => {
      throw new Error('Full');
    });
    photos.delete.mockRejectedValueOnce(new Error('blocked rollback'));
    await expect(
      repository.save(draft, { kind: 'replace', blob: blob() }, original.id, 1),
    ).rejects.toThrow();
    expect(blobs.size).toBe(2);
    await repository.load();
    expect(blobs.size).toBe(1);
    expect(blobs.has(original.sightings[0].photoId!)).toBe(true);
  });

  it('serializes writes and rejects stale edits without losing existing records', async () => {
    const repository = TestBed.inject(LocalSightingRepository);
    const [one, two] = await Promise.all([
      repository.save(draft, { kind: 'keep' }),
      repository.save({ ...draft, birdId: 'chincol' }, { kind: 'keep' }),
    ]);
    expect(one.id).not.toBe(two.id);
    expect(snapshot().sightings).toHaveLength(2);
    await repository.save({ ...draft, comments: 'New' }, { kind: 'keep' }, one.id, 1);
    await expect(repository.save(draft, { kind: 'keep' }, one.id, 1)).rejects.toThrow('cambió');
    expect(snapshot().sightings.find((record) => record.id === one.id)?.comments).toBe('New');
  });

  it('never overwrites corrupt data or clears its photos until explicit recovery', async () => {
    const repository = TestBed.inject(LocalSightingRepository);
    const created = await repository.save(draft, { kind: 'replace', blob: blob() });
    const damaged = { ...snapshot(), sightings: [...snapshot().sightings, { id: 'bad' }] };
    data.set(SIGHTINGS_STORAGE_KEY, JSON.stringify(damaged));
    blobs.set('orphan', blob());
    photos.delete.mockClear();
    const loaded = await repository.load();
    expect(loaded.issue).toBe('invalid');
    expect(loaded.sightings).toHaveLength(1);
    expect(photos.delete).not.toHaveBeenCalled();
    await expect(repository.save(draft, { kind: 'keep' })).rejects.toThrow('recupera');
    const recovered = await repository.recover();
    expect(recovered.issue).toBeNull();
    expect(recovered.sightings[0].id).toBe(created.id);
    expect(blobs.size).toBe(1);
    expect(blobs.has('orphan')).toBe(false);
  });

  it('handles invalid JSON, unavailable storage and the metadata size limit', async () => {
    const metadata = TestBed.inject(LocalSightingMetadata);
    data.set(SIGHTINGS_STORAGE_KEY, '{broken');
    expect(metadata.read().issue).toBe('invalid');
    storage.getItem.mockImplementationOnce(() => {
      throw new Error('SecurityError');
    });
    expect(metadata.read().issue).toBe('unavailable');
    expect(() =>
      metadata.write(
        {
          ...EMPTY_SIGHTINGS,
          sightings: [
            {
              ...draft,
              id: 's1',
              revision: 1,
              visibility: 'private',
              photoId: null,
              comments: 'x'.repeat(MAX_METADATA_BYTES),
            },
          ],
        },
        '{broken',
      ),
    ).toThrow('límite');
  });

  it('detects another writer before committing metadata', () => {
    const metadata = TestBed.inject(LocalSightingMetadata);
    const expected = metadata.read();
    data.set(SIGHTINGS_STORAGE_KEY, JSON.stringify({ ...EMPTY_SIGHTINGS, revision: 1 }));
    expect(() => metadata.write(EMPTY_SIGHTINGS, expected.raw)).toThrow('otra pestaña');
  });
});
