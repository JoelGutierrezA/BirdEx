import { CHILE_REGIONS } from '../../../../shared/catalog/data/geography.mock';

export interface UserPreferences {
  readonly version: 1;
  readonly profileVisibility?: 'private' | 'public';
  readonly defaultRegionId: string | null;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  version: 1,
  defaultRegionId: null,
  profileVisibility: 'private',
};
export type PreferencesIssue = 'invalid' | 'unavailable' | null;
export interface PreferencesLoadResult {
  readonly preferences: UserPreferences;
  readonly issue: PreferencesIssue;
}

export function validDefaultRegion(value: unknown): value is string | null {
  return value === null || CHILE_REGIONS.some((region) => region.id === value);
}
