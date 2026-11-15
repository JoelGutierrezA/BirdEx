import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import {
  DEFAULT_PREFERENCES,
  PreferencesLoadResult,
  UserPreferences,
  validDefaultRegion,
} from '../models/preferences';
import { PreferencesStorage } from './preferences-storage';

export const PREFERENCES_STORAGE_KEY = 'birdex.preferences.v1';

@Injectable({ providedIn: 'root' })
export class LocalPreferencesStorage extends PreferencesStorage {
  private readonly document = inject(DOCUMENT);

  load(): PreferencesLoadResult {
    try {
      const storage = this.document.defaultView?.localStorage;
      if (!storage) throw new Error('unavailable');
      const raw = storage.getItem(PREFERENCES_STORAGE_KEY);
      if (raw === null) return { preferences: DEFAULT_PREFERENCES, issue: null };
      try {
        const value: unknown = JSON.parse(raw);
        if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('invalid');
        const record = value as Record<string, unknown>;
        if (record['version'] !== 1 || !validDefaultRegion(record['defaultRegionId']))
          throw new Error('invalid');
        return {
          preferences: { version: 1, defaultRegionId: record['defaultRegionId'] },
          issue: null,
        };
      } catch {
        return { preferences: DEFAULT_PREFERENCES, issue: 'invalid' };
      }
    } catch {
      return { preferences: DEFAULT_PREFERENCES, issue: 'unavailable' };
    }
  }

  save(preferences: UserPreferences): boolean {
    if (preferences.version !== 1 || !validDefaultRegion(preferences.defaultRegionId)) return false;
    try {
      const storage = this.document.defaultView?.localStorage;
      if (!storage) return false;
      storage.setItem(
        PREFERENCES_STORAGE_KEY,
        JSON.stringify({ version: 1, defaultRegionId: preferences.defaultRegionId }),
      );
      return true;
    } catch {
      return false;
    }
  }
}
