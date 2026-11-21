import type { AppEnvironment } from '../config/app-environment';

/** Navigation only. Never grants a Supabase identity or backend permissions. */
export function demoAccessAllowed(environment: AppEnvironment): boolean {
  return (
    environment.mode === 'demo' &&
    (!environment.production || environment.demoAccessEnabled === true)
  );
}

/** Local-only users preview; never changes identity, roles, JWT or server permissions. */
export function publishedDemoUsersPreviewAllowed(
  environment: AppEnvironment,
  url: string,
): boolean {
  return (
    environment.production &&
    demoAccessAllowed(environment) &&
    /^\/admin\/usuarios(?:\/[A-Za-z0-9_-]{1,100})?(?:[?#]|$)/.test(url)
  );
}
