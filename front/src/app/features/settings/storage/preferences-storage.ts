import { PreferencesLoadResult, UserPreferences } from '../models/preferences';

/** Frontera de persistencia de preferencias, independiente de los datos personales. */
export abstract class PreferencesStorage {
  abstract load(): PreferencesLoadResult;
  abstract save(preferences: UserPreferences): boolean;
}
