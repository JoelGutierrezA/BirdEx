import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { CollectionSnapshot, EMPTY_COLLECTION_SNAPSHOT } from '../models/collection';
import { CollectionLoadResult, CollectionStorage } from '../storage/collection-storage';
import { COLLECTION_STORAGE, CollectionService } from './collection.service';

describe('Personal collection service', () => {
  let storage: {
    load: ReturnType<typeof vi.fn<CollectionStorage['load']>>;
    save: ReturnType<typeof vi.fn<CollectionStorage['save']>>;
  };
  beforeEach(() => {
    storage = {
      load: vi.fn(() => of({ state: EMPTY_COLLECTION_SNAPSHOT, issue: null })),
      save: vi.fn(() => of(true)),
    };
    TestBed.configureTestingModule({
      providers: [{ provide: COLLECTION_STORAGE, useValue: storage }],
    });
  });

  it('derives Chile and all 16 regions from catalog associations', () => {
    const service = TestBed.inject(CollectionService);
    expect(service.birds()).toHaveLength(12);
    expect(service.collections()).toHaveLength(17);
    expect(service.progress()).toEqual({ total: 12, discovered: 0, pending: 12, percentage: 0 });
    for (const region of service.options().regions) {
      const view = service
        .collections()
        .find((collection) => collection.id === `region:${region.id}`)!;
      expect(view.birdIds).toEqual(
        service
          .birds()
          .filter((bird) =>
            bird.locations.some(
              (location) =>
                location.countryId === region.countryId && location.regionId === region.id,
            ),
          )
          .map((bird) => bird.id),
      );
    }
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('counts each discovery once and immediately updates all applicable regions', () => {
    const service = TestBed.inject(CollectionService);
    service.setDiscovered('chucao', true);
    service.setDiscovered('chucao', true);
    service.setDiscovered('not-in-catalog', true);
    expect(service.progress()).toEqual({ total: 12, discovered: 1, pending: 11, percentage: 8 });
    expect(storage.save).toHaveBeenCalledTimes(1);
    for (const view of service.collections())
      expect(view.progress.discovered).toBe(view.birdIds.includes('chucao') ? 1 : 0);
    service.toggleDiscovered('chucao');
    expect(service.progress().discovered).toBe(0);
    expect(service.collections().every((view) => view.progress.discovered === 0)).toBe(true);
  });

  it('shares a discovery across overlapping lists without duplicating it', () => {
    const service = TestBed.inject(CollectionService);
    const first = service.createCollection({
      name: ' Favoritas ',
      description: ' Mi lista ',
      birdIds: ['chucao', 'chucao', 'chincol', 'unknown'],
    })!;
    const second = service.createCollection({
      name: 'Bosque',
      description: '',
      birdIds: ['chucao'],
    })!;
    expect(first).not.toBe(second);
    service.toggleDiscovered('chucao');
    expect(service.personalCollections()[0]).toMatchObject({
      name: 'Favoritas',
      description: 'Mi lista',
      birdIds: ['chucao', 'chincol'],
    });
    expect(service.collections().find((view) => view.id === `custom:${first}`)?.progress).toEqual({
      total: 2,
      discovered: 1,
      pending: 1,
      percentage: 50,
    });
    expect(
      service.collections().find((view) => view.id === `custom:${second}`)?.progress.percentage,
    ).toBe(100);
    expect(service.progress().discovered).toBe(1);
  });

  it('edits metadata and membership, and deleting a list preserves discoveries', () => {
    const service = TestBed.inject(CollectionService);
    const id = service.createCollection({ name: 'Inicial', description: '', birdIds: ['chucao'] })!;
    service.setDiscovered('chucao', true);
    expect(
      service.updateCollection(id, {
        name: 'Nueva',
        description: 'Editada',
        birdIds: ['chincol', 'chincol'],
      }),
    ).toBe(true);
    expect(service.personalCollections()[0]).toEqual({
      id,
      name: 'Nueva',
      description: 'Editada',
      birdIds: ['chincol'],
    });
    expect(
      service.collections().find((view) => view.id === `custom:${id}`)?.progress.discovered,
    ).toBe(0);
    expect(service.isDiscovered('chucao')).toBe(true);
    service.deleteCollection(id);
    expect(service.personalCollections()).toHaveLength(0);
    expect(service.progress().discovered).toBe(1);
    const writes = storage.save.mock.calls.length;
    service.deleteCollection(id);
    expect(storage.save).toHaveBeenCalledTimes(writes);
  });

  it('allows empty lists with finite zero progress and rejects invalid names/descriptions', () => {
    const service = TestBed.inject(CollectionService);
    const id = service.createCollection({ name: 'Vacía', description: '', birdIds: [] });
    expect(service.collections().find((view) => view.id === `custom:${id}`)?.progress).toEqual({
      total: 0,
      discovered: 0,
      pending: 0,
      percentage: 0,
    });
    for (const name of ['   ', 'x'.repeat(81)])
      expect(service.createCollection({ name, description: '', birdIds: [] })).toBeNull();
    expect(
      service.createCollection({ name: 'Lista', description: 'x'.repeat(501), birdIds: [] }),
    ).toBeNull();
    expect(
      service.updateCollection('missing', { name: 'Lista', description: '', birdIds: [] }),
    ).toBe(false);
    expect(service.personalCollections()).toHaveLength(1);
  });

  it('restores a saved snapshot without deleting references missing from the available catalog', () => {
    storage.load.mockReturnValue(
      of({
        issue: null,
        state: {
          version: 1,
          discoveredBirdIds: ['chucao', 'removed'],
          collections: [
            { id: 'one', name: 'Bosque', description: '', birdIds: ['chucao', 'removed'] },
          ],
        },
      }),
    );
    const service = TestBed.inject(CollectionService);
    expect([...service.discoveredIds()]).toEqual(['chucao']);
    expect(service.personalCollections()[0].birdIds).toEqual(['chucao', 'removed']);
    expect(service.isManuallyDiscovered('removed')).toBe(true);
    expect(service.collections().find((view) => view.id === 'custom:one')?.birdIds).toEqual([
      'chucao',
    ]);
    expect(service.storageNotice()).toBe('');
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('restores progress in a new service instance after saving', () => {
    let saved: CollectionSnapshot = EMPTY_COLLECTION_SNAPSHOT;
    storage.load.mockImplementation(() => of({ state: saved, issue: null }));
    storage.save.mockImplementation((state) => {
      saved = structuredClone(state);
      return of(true);
    });
    const first = TestBed.inject(CollectionService);
    first.toggleDiscovered('chucao');
    const id = first.createCollection({
      name: 'Persistente',
      description: 'Lista',
      birdIds: ['chucao'],
    });
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: COLLECTION_STORAGE, useValue: storage }],
    });
    const restored = TestBed.inject(CollectionService);
    expect(restored.isDiscovered('chucao')).toBe(true);
    expect(restored.personalCollections()[0].id).toBe(id);
    expect(
      restored.collections().find((view) => view.id === `custom:${id}`)?.progress.percentage,
    ).toBe(100);
  });

  it('keeps changes in memory and continues after a failed write', () => {
    storage.save
      .mockReturnValueOnce(throwError(() => new Error('offline')))
      .mockReturnValue(of(true));
    const service = TestBed.inject(CollectionService);
    service.toggleDiscovered('chucao');
    expect(service.isDiscovered('chucao')).toBe(true);
    expect(service.storageNotice()).toContain('No pudimos guardar');
    service.toggleDiscovered('chincol');
    expect(service.progress().discovered).toBe(2);
    expect(service.storageNotice()).toBe('');
  });

  it('queues asynchronous writes in order while updating the UI immediately', () => {
    const pending = new Subject<boolean>();
    storage.save.mockReturnValueOnce(pending).mockReturnValue(of(true));
    const service = TestBed.inject(CollectionService);
    service.toggleDiscovered('chucao');
    service.toggleDiscovered('chincol');
    expect(service.progress().discovered).toBe(2);
    expect(storage.save).toHaveBeenCalledTimes(1);
    pending.next(true);
    pending.complete();
    expect(storage.save).toHaveBeenCalledTimes(2);
    expect(storage.save.mock.lastCall![0].discoveredBirdIds).toEqual(['chucao', 'chincol']);
  });

  it('waits for loading before accepting changes and tolerates unavailable storage', () => {
    const pending = new Subject<CollectionLoadResult>();
    storage.load.mockReturnValue(pending);
    const service = TestBed.inject(CollectionService);
    expect(service.ready()).toBe(false);
    service.toggleDiscovered('chucao');
    expect(storage.save).not.toHaveBeenCalled();
    pending.next({ state: EMPTY_COLLECTION_SNAPSHOT, issue: 'unavailable' });
    pending.complete();
    expect(service.ready()).toBe(true);
    expect(service.storageNotice()).toContain('No pudimos guardar');
    storage.save.mockReturnValue(of(false));
    service.toggleDiscovered('chucao');
    expect(service.isDiscovered('chucao')).toBe(true);
    expect(service.storageNotice()).toContain('No pudimos guardar');
  });
});
