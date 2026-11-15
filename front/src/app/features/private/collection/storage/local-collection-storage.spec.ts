import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { CollectionSnapshot, EMPTY_COLLECTION_SNAPSHOT } from '../models/collection';
import { COLLECTION_STORAGE_KEY, LocalCollectionStorage } from './local-collection-storage';

describe('Local collection storage', () => {
  let data: Map<string, string>;
  let storage: { getItem: ReturnType<typeof vi.fn>; setItem: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    data = new Map();
    storage = {
      getItem: vi.fn((key: string) => data.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => {
        data.set(key, value);
      }),
    };
    TestBed.configureTestingModule({
      providers: [{ provide: DOCUMENT, useValue: { defaultView: { localStorage: storage } } }],
    });
  });

  it('starts empty without writing or requiring a stored record', async () => {
    expect(await firstValueFrom(TestBed.inject(LocalCollectionStorage).load())).toEqual({
      state: EMPTY_COLLECTION_SNAPSHOT,
      issue: null,
    });
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('round-trips only IDs and collection metadata, deduplicating entries', async () => {
    const adapter = TestBed.inject(LocalCollectionStorage);
    const state = {
      version: 1,
      discoveredBirdIds: ['chucao', 'chucao'],
      collections: [
        {
          id: 'favorites',
          name: ' Favoritas ',
          description: ' Mi lista ',
          birdIds: ['chucao', 'chucao'],
          photograph: 'excluded',
        },
      ],
      latitude: -33,
      profile: { name: 'excluded' },
    } as unknown as CollectionSnapshot;
    expect(await firstValueFrom(adapter.save(state))).toBe(true);
    const saved = JSON.parse(data.get(COLLECTION_STORAGE_KEY)!);
    expect(saved).toEqual({
      version: 1,
      discoveredBirdIds: ['chucao'],
      collections: [
        { id: 'favorites', name: 'Favoritas', description: 'Mi lista', birdIds: ['chucao'] },
      ],
    });
    expect(await firstValueFrom(adapter.load())).toEqual({ state: saved, issue: null });
  });

  it.each([
    '{broken',
    'null',
    '[]',
    '{"version":2,"discoveredBirdIds":[],"collections":[]}',
    '{"version":1,"discoveredBirdIds":false,"collections":[]}',
  ])('recovers safely from invalid storage: %s', async (raw) => {
    data.set(COLLECTION_STORAGE_KEY, raw);
    const result = await firstValueFrom(TestBed.inject(LocalCollectionStorage).load());
    expect(result).toEqual({ state: EMPTY_COLLECTION_SNAPSHOT, issue: 'invalid' });
  });

  it('recovers valid collections while rejecting duplicates, wrong types and oversized fields', async () => {
    data.set(
      COLLECTION_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        discoveredBirdIds: ['chucao', 'chucao', 12, '', ' chincol'],
        collections: [
          { id: 'one', name: ' Válida ', birdIds: ['chucao', null, 'chucao'] },
          { id: 'one', name: 'Duplicada', birdIds: [] },
          { id: 'bad', name: false, birdIds: [] },
          { id: 'empty', name: '   ', birdIds: [] },
          { id: 'long', name: 'x'.repeat(81), birdIds: [] },
          { id: 'long-description', name: 'Lista', description: 'x'.repeat(501), birdIds: [] },
          null,
        ],
      }),
    );
    expect(await firstValueFrom(TestBed.inject(LocalCollectionStorage).load())).toEqual({
      issue: 'invalid',
      state: {
        version: 1,
        discoveredBirdIds: ['chucao'],
        collections: [{ id: 'one', name: 'Válida', description: '', birdIds: ['chucao'] }],
      },
    });
  });

  it('discards unsupported fields in recovered data, including photos and coordinates', async () => {
    data.set(
      COLLECTION_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        discoveredBirdIds: ['chucao'],
        latitude: -33,
        collections: [{ id: 'one', name: 'Lista', birdIds: ['chucao'], photograph: 'excluded' }],
      }),
    );
    expect(await firstValueFrom(TestBed.inject(LocalCollectionStorage).load())).toEqual({
      issue: 'invalid',
      state: {
        version: 1,
        discoveredBirdIds: ['chucao'],
        collections: [{ id: 'one', name: 'Lista', description: '', birdIds: ['chucao'] }],
      },
    });
  });

  it('handles blocked storage access and quota failures without throwing', async () => {
    storage.getItem.mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });
    storage.setItem.mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    const adapter = TestBed.inject(LocalCollectionStorage);
    expect((await firstValueFrom(adapter.load())).issue).toBe('unavailable');
    expect(await firstValueFrom(adapter.save(EMPTY_COLLECTION_SNAPSHOT))).toBe(false);
  });

  it('handles unavailable window storage', async () => {
    TestBed.overrideProvider(DOCUMENT, { useValue: { defaultView: null } });
    const adapter = TestBed.inject(LocalCollectionStorage);
    expect((await firstValueFrom(adapter.load())).issue).toBe('unavailable');
    expect(await firstValueFrom(adapter.save(EMPTY_COLLECTION_SNAPSHOT))).toBe(false);
  });
});
