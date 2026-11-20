import type { AppEnvironment } from '../config/app-environment';

/** Navigation only. Never grants a Supabase identity or backend permissions. */
export function demoAccessAllowed(environment: AppEnvironment): boolean {
  return (
    environment.mode === 'demo' &&
    (!environment.production || environment.demoAccessEnabled === true)
  );
}
