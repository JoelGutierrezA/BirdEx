import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { DEFAULT_PREFERENCES } from '../models/preferences';
import {
  LocalPreferencesStorage,
  PREFERENCES_STORAGE_KEY,
} from '../storage/local-preferences-storage';
import { PreferencesService } from './preferences.service';

describe('Local region preferences', () => {
  let data: Map<string, string>;
  let storage: { getItem: ReturnType<typeof vi.fn>; setItem: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    data = new Map([
      ['birdex.collections.v1', 'preserved'],
      ['unrelated', 'preserved'],
    ]);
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
  it('defaults to private, restores profile visibility and preserves independent region preferences', () => {
    const service = TestBed.inject(PreferencesService);
    expect(service.profileVisibility()).toBe('private');
    expect(service.setProfileVisibility('public')).toBe(true);
    service.setDefaultRegion('CL-LL');
    expect(TestBed.inject(LocalPreferencesStorage).load().preferences).toMatchObject({
      profileVisibility: 'public',
      defaultRegionId: 'CL-LL',
    });
    service.setProfileVisibility('private');
    expect(TestBed.inject(LocalPreferencesStorage).load().preferences.profileVisibility).toBe(
      'private',
    );
    expect(service.defaultRegionId()).toBe('CL-LL');
  });
  it('migrates old preferences without overwriting them', () => {
    const raw = JSON.stringify({ version: 1, defaultRegionId: 'CL-LL' });
    data.set(PREFERENCES_STORAGE_KEY, raw);
    const service = TestBed.inject(PreferencesService);
    expect(service.profileVisibility()).toBe('private');
    expect(service.defaultRegionId()).toBe('CL-LL');
    expect(service.issue()).toBeNull();
    expect(data.get(PREFERENCES_STORAGE_KEY)).toBe(raw);
  });
  it('falls back to private on invalid profile visibility', () => {
    data.set(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ version: 1, defaultRegionId: null, profileVisibility: 'invalid' }),
    );
    expect(TestBed.inject(PreferencesService).profileVisibility()).toBe('private');
    expect(TestBed.inject(PreferencesService).issue()).toBe('invalid');
  });
  it('reports failed privacy persistence and retains the choice in memory', () => {
    storage.setItem.mockImplementation(() => {
      throw new Error('quota');
    });
    const service = TestBed.inject(PreferencesService);
    expect(service.setProfileVisibility('public')).toBe(false);
    expect(service.profileVisibility()).toBe('public');
    expect(service.issue()).toBe('unavailable');
  });
  it('starts with Chile and does not write on initialization', () => {
    const service = TestBed.inject(PreferencesService);
    expect(service.preferences()).toEqual(DEFAULT_PREFERENCES);
    expect(service.regions).toHaveLength(16);
    expect(storage.setItem).not.toHaveBeenCalled();
  });
  it('persists and restores only valid region IDs, and can return to Chile', () => {
    const service = TestBed.inject(PreferencesService);
    for (const region of service.regions) expect(service.setDefaultRegion(region.id)).toBe(true);
    expect(service.setDefaultRegion('CL-LL')).toBe(true);
    expect(TestBed.inject(LocalPreferencesStorage).load()).toEqual({
      preferences: { version: 1, defaultRegionId: 'CL-LL', profileVisibility: 'private' },
      issue: null,
    });
    expect(data.get('birdex.collections.v1')).toBe('preserved');
    expect(data.get('unrelated')).toBe('preserved');
    expect(service.setDefaultRegion('unknown')).toBe(false);
    expect(service.defaultRegionId()).toBe('CL-LL');
    expect(service.setDefaultRegion(null)).toBe(true);
    expect(service.defaultRegionId()).toBeNull();
  });
  it.each([
    '{broken',
    'null',
    '[]',
    '{"version":2,"defaultRegionId":"CL-LL"}',
    '{"version":1,"defaultRegionId":"CL-XX"}',
    '{"version":1,"defaultRegionId":12}',
    '{"version":1}',
  ])('falls back on invalid stored preferences without overwriting: %s', (raw) => {
    data.set(PREFERENCES_STORAGE_KEY, raw);
    const service = TestBed.inject(PreferencesService);
    expect(service.defaultRegionId()).toBeNull();
    expect(service.issue()).toBe('invalid');
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(service.setDefaultRegion('CL-RM')).toBe(true);
    expect(service.issue()).toBeNull();
  });
  it('continues in memory when reading and writing are blocked', () => {
    storage.getItem.mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });
    storage.setItem.mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    const service = TestBed.inject(PreferencesService);
    expect(service.issue()).toBe('unavailable');
    expect(service.setDefaultRegion('CL-LL')).toBe(false);
    expect(service.defaultRegionId()).toBe('CL-LL');
    expect(service.issue()).toBe('unavailable');
  });
  it('handles unavailable window storage and strips extra fields from writes', () => {
    const adapter = TestBed.inject(LocalPreferencesStorage);
    adapter.save({ version: 1, defaultRegionId: 'CL-LL', secret: 'excluded' } as never);
    expect(JSON.parse(data.get(PREFERENCES_STORAGE_KEY)!)).toEqual({
      version: 1,
      defaultRegionId: 'CL-LL',
      profileVisibility: 'private',
    });
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: DOCUMENT, useValue: { defaultView: null } }],
    });
    const unavailable = TestBed.inject(LocalPreferencesStorage);
    expect(unavailable.load().issue).toBe('unavailable');
    expect(unavailable.save(DEFAULT_PREFERENCES)).toBe(false);
  });
});
