import type { AppEnvironment } from '../config/app-environment';

/** Navigation only. Never grants a Supabase identity or backend permissions. */
export function demoAccessAllowed(environment: AppEnvironment): boolean {
  return environment.demoAccessEnabled ?? (!environment.production && environment.mode === 'demo');
}

export function realAuthAllowed(environment: AppEnvironment): boolean {
  return environment.realAuthEnabled ?? environment.mode === 'real';
}
