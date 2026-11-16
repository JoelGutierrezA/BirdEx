import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, firstValueFrom, of, throwError } from 'rxjs';
import { ExplorationService } from '../../map/services/exploration.service';
import { BIRDS } from '../../../../shared/catalog/data/birds.mock';
import { CatalogService } from '../../../../shared/catalog/services/catalog.service';
import { PreferencesService } from '../../settings/services/preferences.service';
import { PersonalSighting } from '../../sightings/models/sighting';
import { SightingsService } from '../../sightings/services/sightings.service';
import { MOCK_OBSERVERS } from '../data/observers.mock';
import { CommunityProfile, CommunitySource, ObserverSource } from '../models/community';
import { CommunityService, projectProfile } from './community.service';

const publicProfile = (profile: CommunityProfile) => {
  if (profile.state !== 'public') throw new Error('Expected a public profile');
  return profile;
};
describe('Community public projections', () => {
  it('deduplicates species, counts only eligible records and orders by observed date', () => {
    const profile = publicProfile(projectProfile(MOCK_OBSERVERS[0], BIRDS));
    expect(profile.stats).toEqual({ species: 2, sightings: 3 });
    expect(profile.album.find((entry) => entry.bird.id === 'chucao')?.sightingCount).toBe(2);
    expect(profile.sightings.map((record) => record.observedOn)).toEqual([
      '2025-03-12',
      '2025-02-10',
      '2025-01-08',
    ]);
    expect(profile.album.some((entry) => entry.bird.id === 'condor-andino')).toBe(false);
  });
  it('does not expose identity, counts, album or records of a private observer', () => {
    expect(projectProfile(MOCK_OBSERVERS[3], BIRDS)).toEqual({
      state: 'private',
      id: 'demo-reserva',
    });
  });
  it('omits unknown or inactive species and invalid public locations', () => {
    const observer = MOCK_OBSERVERS[0];
    const sightings = [
      observer.sightings[0],
      { ...observer.sightings[0], id: 'unknown', birdId: 'missing' },
      { ...observer.sightings[0], id: 'no-location', location: null },
      {
        ...observer.sightings[0],
        id: 'invalid-location',
        location: { latitude: 91, longitude: 0, name: '' },
      },
    ];
    expect(publicProfile(projectProfile({ ...observer, sightings }, BIRDS)).stats.sightings).toBe(
      1,
    );
    expect(
      publicProfile(
        projectProfile(
          observer,
          BIRDS.filter((bird) => bird.id !== 'chucao'),
        ),
      ).album.map((entry) => entry.bird.id),
    ).toEqual(['chincol']);
  });
  it('copies only safe fields, approximates or hides coordinates and uses attributed catalog photos', () => {
    const original = structuredClone(MOCK_OBSERVERS[0]);
    const record = {
      ...original.sightings[0],
      comments: 'PRIVATE_COMMENT',
      photoId: 'PRIVATE_PHOTO',
      email: 'PRIVATE_EMAIL',
      credentials: 'PRIVATE_PASSWORD',
    };
    const result = publicProfile(projectProfile({ ...original, sightings: [record] }, BIRDS));
    const encoded = JSON.stringify(result);
    for (const secret of [
      'PRIVATE_COMMENT',
      'PRIVATE_PHOTO',
      'PRIVATE_EMAIL',
      'PRIVATE_PASSWORD',
      '-33.45678',
      '-70.65432',
      'Punto ficticio',
    ])
      expect(encoded).not.toContain(secret);
    expect(result.sightings[0].sharedComment).toBe(record.sharedComment);
    expect(result.sightings[0].referencePhoto).toEqual(
      BIRDS.find((bird) => bird.id === record.birdId)!.photo,
    );
    expect(result.sightings[0].referencePhoto?.license).toBeTruthy();
    expect(publicProfile(projectProfile(original, BIRDS)).sightings[0].location).toBeNull();
    expect(MOCK_OBSERVERS[0]).toEqual(original);
  });
  it('supports empty public profiles and records without shared photographs', () => {
    expect(publicProfile(projectProfile(MOCK_OBSERVERS[2], BIRDS)).stats).toEqual({
      species: 0,
      sightings: 0,
    });
    expect(
      publicProfile(projectProfile(MOCK_OBSERVERS[1], BIRDS)).sightings.every(
        (record) => record.referencePhoto === null,
      ),
    ).toBe(true);
  });
});

describe('Community service queries and local preview', () => {
  let catalog: BehaviorSubject<typeof BIRDS>;
  let observers: BehaviorSubject<readonly ObserverSource[]>;
  let records: ReturnType<typeof signal<readonly PersonalSighting[]>>;
  let visibility: ReturnType<typeof signal<'private' | 'public'>>;
  let loading: ReturnType<typeof signal<boolean>>;
  let issue: ReturnType<typeof signal<'invalid' | 'unavailable' | null>>;
  beforeEach(() => {
    catalog = new BehaviorSubject(BIRDS);
    observers = new BehaviorSubject(MOCK_OBSERVERS);
    records = signal([MOCK_OBSERVERS[0].sightings[0]]);
    visibility = signal('private');
    loading = signal(false);
    issue = signal(null);
    TestBed.configureTestingModule({
      providers: [
        { provide: CommunitySource, useValue: { observers: () => observers.asObservable() } },
        {
          provide: ExplorationService,
          useValue: { findRegionAt: vi.fn(() => of({ countryId: 'CL', regionId: 'CL-RM' })) },
        },
        { provide: CatalogService, useValue: { search: () => catalog.asObservable() } },
        { provide: SightingsService, useValue: { records, loading, issue } },
        { provide: PreferencesService, useValue: { profileVisibility: visibility } },
      ],
    });
  });
  it('queries only eligible sightings of a species, ordered by observation date', async () => {
    const service = TestBed.inject(CommunityService);
    const feed = await firstValueFrom(service.speciesSightings('chucao'));
    if (feed.state !== 'ready') throw new Error('Expected ready');
    expect(feed.sightings.map((record) => record.id)).toEqual(['brisa-2', 'brisa-1']);
    expect(feed.sightings[0].location).toBeNull();
    expect(JSON.stringify(feed)).not.toContain('reserva-1');
    expect(JSON.stringify(feed)).not.toContain('-33.45678');
    expect(await firstValueFrom(service.speciesSightings('unknown'))).toEqual({
      state: 'ready',
      sightings: [],
    });
    catalog.next(BIRDS.filter((bird) => bird.id !== 'chucao'));
    expect(await firstValueFrom(service.speciesSightings('chucao'))).toEqual({
      state: 'ready',
      sightings: [],
    });
  });
  it('derives explorer regions only from public coordinates and retains protected locations without a region', async () => {
    const geo = TestBed.inject(ExplorationService);
    const result = await firstValueFrom(TestBed.inject(CommunityService).explorerData());
    if (result.state !== 'ready') throw new Error('Expected ready');
    expect(result.sightings).toHaveLength(5);
    expect(result.sightings.find((record) => record.id === 'brisa-2')!.publicRegionId).toBeNull();
    expect(result.sightings.find((record) => record.id === 'brisa-1')!.publicRegionId).toBe(
      'CL-RM',
    );
    expect(geo.findRegionAt).toHaveBeenCalledTimes(3);
    for (const [point] of vi.mocked(geo.findRegionAt).mock.calls) {
      expect(point[0]).not.toBe(-70.65432);
      expect(point[1]).not.toBe(-33.45678);
    }
    expect(JSON.stringify(result)).not.toContain('brisa-privado');
    expect(JSON.stringify(result)).not.toContain('reserva-1');
  });
  it('does not apply the Home limit to explorer records', async () => {
    const observer = MOCK_OBSERVERS[0];
    observers.next([
      {
        ...observer,
        sightings: Array.from({ length: 12 }, (_, i) => ({
          ...observer.sightings[0],
          id: 'test-' + i,
        })),
      },
    ]);
    const service = TestBed.inject(CommunityService);
    const explorer = await firstValueFrom(service.explorerData());
    expect(explorer.state === 'ready' && explorer.sightings.length).toBe(12);
    const latest = await firstValueFrom(service.latestSightings());
    expect(latest.state === 'ready' && latest.sightings.length).toBe(5);
  });
  it('handles failed geography without consulting private locations or hiding all other results', async () => {
    vi.mocked(TestBed.inject(ExplorationService).findRegionAt).mockReturnValue(
      throwError(() => new Error('failed')),
    );
    const result = await firstValueFrom(TestBed.inject(CommunityService).explorerData());
    if (result.state !== 'ready') throw new Error('Expected ready');
    expect(result.geographyIssue).toBe(true);
    expect(result.sightings.every((record) => record.publicRegionId === null)).toBe(true);
    expect(result.sightings).toHaveLength(5);
  });
  it('returns the five latest eligible mock records globally, without personal data or exact coordinates', async () => {
    const service = TestBed.inject(CommunityService);
    const feed = await firstValueFrom(service.latestSightings());
    if (feed.state !== 'ready') throw new Error('Expected ready feed');
    expect(feed.sightings.map((record) => record.id)).toEqual([
      'horizonte-1',
      'horizonte-2',
      'brisa-2',
      'brisa-3',
      'brisa-1',
    ]);
    expect(feed.sightings[0].observer).toEqual({
      id: 'demo-horizonte',
      name: 'Horizonte Austral',
      initials: 'HA',
    });
    const encoded = JSON.stringify(feed);
    for (const secret of [
      'reserva-1',
      'brisa-privado',
      'Reserva del Sur',
      '-33.45678',
      '-70.65432',
      'photoId',
      'Punto ficticio',
    ])
      expect(encoded).not.toContain(secret);
    expect(feed.sightings.find((record) => record.id === 'brisa-2')!.location).toBeNull();
    // Un registro local más reciente no se mezcla en la consulta comunitaria.
    visibility.set('public');
    records.set([{ ...records()[0], id: 'local-only', observedOn: '2026-01-01' }]);
    TestBed.tick();
    expect(JSON.stringify(await firstValueFrom(service.latestSightings()))).not.toContain(
      'local-only',
    );
  });
  it('caps the combined feed at five records after sorting, with stable ties', async () => {
    const observer = MOCK_OBSERVERS[0];
    observers.next([
      {
        ...observer,
        sightings: Array.from({ length: 8 }, (_, index) => ({
          ...observer.sightings[0],
          id: 'extra-' + index,
          observedOn: index < 2 ? '2025-05-01' : '2025-01-01',
        })).reverse(),
      },
    ]);
    const feed = await firstValueFrom(TestBed.inject(CommunityService).latestSightings());
    if (feed.state !== 'ready') throw new Error('Expected ready feed');
    expect(feed.sightings).toHaveLength(5);
    expect(feed.sightings.map((record) => record.id)).toEqual([
      'extra-0',
      'extra-1',
      'extra-2',
      'extra-3',
      'extra-4',
    ]);
  });
  it('updates the feed on privacy and catalogue changes, handles missing locations and honest empty states', () => {
    const results: unknown[] = [];
    const subscription = TestBed.inject(CommunityService)
      .latestSightings()
      .subscribe((result) => results.push(result));
    observers.next(
      MOCK_OBSERVERS.map((observer) => ({ ...observer, profileVisibility: 'private' })),
    );
    expect(results.at(-1)).toEqual({ state: 'ready', sightings: [] });
    observers.next(
      MOCK_OBSERVERS.map((observer) => ({
        ...observer,
        sightings: observer.sightings.map((record) => ({ ...record, visibility: 'private' })),
      })),
    );
    expect(results.at(-1)).toEqual({ state: 'ready', sightings: [] });
    observers.next(
      MOCK_OBSERVERS.map((observer) => ({
        ...observer,
        sightings: observer.sightings.map((record) => ({ ...record, location: null })),
      })),
    );
    expect(results.at(-1)).toEqual({ state: 'ready', sightings: [] });
    observers.next(MOCK_OBSERVERS);
    catalog.next([]);
    expect(results.at(-1)).toEqual({ state: 'ready', sightings: [] });
    observers.next([]);
    expect(results.at(-1)).toEqual({ state: 'ready', sightings: [] });
    subscription.unsubscribe();
  });
  it('provides safe observer summaries, missing states and public-only subqueries', async () => {
    const service = TestBed.inject(CommunityService);
    const summaries = await firstValueFrom(service.observers());
    expect(summaries).toHaveLength(4);
    expect(summaries[3]).toEqual({ id: 'demo-reserva', state: 'private' });
    expect(await firstValueFrom(service.profile('missing'))).toEqual({ state: 'missing' });
    expect(await firstValueFrom(service.sightings('demo-reserva'))).toEqual([]);
    expect(await firstValueFrom(service.sharedSpecies('demo-reserva'))).toEqual([]);
    expect(await firstValueFrom(service.statistics('demo-reserva'))).toBeNull();
    expect(await firstValueFrom(service.statistics('demo-brisa'))).toEqual({
      species: 2,
      sightings: 3,
    });
  });
  it('reacts to catalogue deactivation, deletion and profile privacy changes', () => {
    const results: CommunityProfile[] = [];
    const subscription = TestBed.inject(CommunityService)
      .profile('demo-brisa')
      .subscribe((profile) => results.push(profile));
    catalog.next(BIRDS.filter((bird) => bird.id !== 'chucao'));
    expect(publicProfile(results.at(-1)!).stats).toEqual({ species: 1, sightings: 1 });
    catalog.next([]);
    expect(publicProfile(results.at(-1)!).album).toEqual([]);
    observers.next(
      MOCK_OBSERVERS.map((observer) => ({ ...observer, profileVisibility: 'private' })),
    );
    expect(results.at(-1)).toEqual({ state: 'private', id: 'demo-brisa' });
    subscription.unsubscribe();
  });
  it('keeps personal data local and updates the preview without mutating records', async () => {
    const original = structuredClone(records());
    const results: CommunityProfile[] = [];
    const subscription = TestBed.inject(CommunityService)
      .preview()
      .subscribe((profile) => results.push(profile));
    TestBed.tick();
    expect(results.at(-1)).toEqual({ state: 'private', id: 'local-preview' });
    visibility.set('public');
    TestBed.tick();
    const profile = publicProfile(results.at(-1)!);
    expect(profile.stats.sightings).toBe(1);
    expect(profile.sightings[0].sharedComment).toBeNull();
    expect(profile.sightings[0].referencePhoto).toBeNull();
    records.set([{ ...records()[0], publicLocationMode: 'hidden' }]);
    TestBed.tick();
    expect(publicProfile(results.at(-1)!).sightings[0].location).toBeNull();
    records.set([{ ...records()[0], visibility: 'private' }]);
    TestBed.tick();
    expect(publicProfile(results.at(-1)!).stats.sightings).toBe(0);
    visibility.set('private');
    TestBed.tick();
    expect(results.at(-1)).toEqual({ state: 'private', id: 'local-preview' });
    expect(original).toEqual([MOCK_OBSERVERS[0].sightings[0]]);
    expect(await firstValueFrom(TestBed.inject(CommunityService).statistics('demo-brisa'))).toEqual(
      { species: 2, sightings: 3 },
    );
    subscription.unsubscribe();
  });
  it('does not present incomplete local records as a completed public preview', () => {
    visibility.set('public');
    loading.set(true);
    let result: CommunityProfile | undefined;
    const subscription = TestBed.inject(CommunityService)
      .preview()
      .subscribe((profile) => (result = profile));
    TestBed.tick();
    expect(result?.state).toBe('loading');
    loading.set(false);
    issue.set('invalid');
    TestBed.tick();
    expect(result?.state).toBe('unavailable');
    subscription.unsubscribe();
  });
  it('handles failed source queries without revealing data', async () => {
    TestBed.overrideProvider(CommunitySource, {
      useValue: { observers: () => throwError(() => new Error('failed')) },
    });
    const service = TestBed.inject(CommunityService);
    expect(await firstValueFrom(service.profile('demo-brisa'))).toEqual({ state: 'unavailable' });
    expect(await firstValueFrom(service.observers())).toEqual([]);
    expect(await firstValueFrom(service.latestSightings())).toEqual({ state: 'unavailable' });
  });
  it('does not initialize personal storage to consult mock observers', async () => {
    const personal = vi.fn(() => {
      throw new Error('personal storage should not load');
    });
    TestBed.overrideProvider(SightingsService, { useFactory: personal });
    expect(
      (await firstValueFrom(TestBed.inject(CommunityService).profile('demo-brisa'))).state,
    ).toBe('public');
    expect((await firstValueFrom(TestBed.inject(CommunityService).latestSightings())).state).toBe(
      'ready',
    );
    expect(personal).not.toHaveBeenCalled();
  });
});
