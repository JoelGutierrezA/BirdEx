import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { CHILE_REGIONS } from '../../../../shared/catalog/data/geography.mock';
import { PreferencesIssue, validDefaultRegion } from '../models/preferences';
import { LocalPreferencesStorage } from '../storage/local-preferences-storage';
import { PreferencesStorage } from '../storage/preferences-storage';

export const PREFERENCES_STORAGE = new InjectionToken<PreferencesStorage>('PreferencesStorage', {
  providedIn: 'root',
  factory: () => inject(LocalPreferencesStorage),
});

@Injectable({ providedIn: 'root' })
export class PreferencesService {
  private readonly storage = inject(PREFERENCES_STORAGE);
  private readonly loaded = this.storage.load();
  private readonly state = signal(this.loaded.preferences);
  readonly preferences = this.state.asReadonly();
  readonly defaultRegionId = computed(() => this.preferences().defaultRegionId);
  readonly profileVisibility = computed(() => this.preferences().profileVisibility ?? 'private');
  setProfileVisibility(value: 'private' | 'public'): boolean {
    if (value !== 'private' && value !== 'public') return false;
    const preferences = { ...this.preferences(), profileVisibility: value };
    const saved = this.storage.save(preferences);
    this.state.set(preferences);
    this.issue.set(saved ? null : 'unavailable');
    return saved;
  }
  readonly regions = CHILE_REGIONS;
  readonly issue = signal<PreferencesIssue>(this.loaded.issue);

  setDefaultRegion(regionId: string | null): boolean {
    if (!validDefaultRegion(regionId)) return false;
    const preferences = { ...this.preferences(), version: 1 as const, defaultRegionId: regionId };
    const saved = this.storage.save(preferences);
    this.state.set(preferences);
    this.issue.set(saved ? null : 'unavailable');
    return saved;
  }
}
