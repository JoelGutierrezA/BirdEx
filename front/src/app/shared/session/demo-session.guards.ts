import { inject } from '@angular/core';
import { CanActivateFn, PRIMARY_OUTLET, Router } from '@angular/router';
import { SESSION_ACCESS, DemoSessionService } from './demo-session.service';
import { APP_ENVIRONMENT } from '../config/app-environment';
import { AuthService } from '../auth/auth.service';
import { demoAccessAllowed, realAuthAllowed } from './demo-access';

/** Solo destinos internos conocidos; conserva sus consultas y fragmentos. */
export function demoReturnDestination(
  value: string | null | undefined,
  router: Router,
): string | undefined {
  if (
    !value ||
    value.length > 4096 ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    /[\\\u0000-\u001f]/.test(value)
  )
    return undefined;
  try {
    const tree = router.parseUrl(value);
    if (Object.keys(tree.root.children).some((outlet) => outlet !== PRIMARY_OUTLET))
      return undefined;
    const segments = tree.root.children[PRIMARY_OUTLET]?.segments ?? [];
    if (segments.some((segment) => Object.keys(segment.parameters).length > 0)) return undefined;
    const paths = segments.map((segment) => segment.path);
    const id = (part: string | undefined) => Boolean(part && /^[A-Za-z0-9_-]{1,100}$/.test(part));
    const adminAllowed =
      paths[0] === 'admin' &&
      (paths.length === 1 ||
        (paths.length === 2 &&
          ['dashboard', 'aves', 'usuarios', 'avistamientos', 'ubicaciones'].includes(paths[1])) ||
        (paths.length === 3 && ['aves', 'usuarios'].includes(paths[1]) && id(paths[2])) ||
        (paths.length === 4 && paths[1] === 'aves' && id(paths[2]) && paths[3] === 'editar'));
    const allowed =
      (paths.length === 1 &&
        [
          'home',
          'mi-birdex',
          'perfil',
          'configuracion',
          'mapa',
          'aves',
          'mis-avistamientos',
        ].includes(paths[0])) ||
      (paths.length === 2 && paths[0] === 'aves' && id(paths[1])) ||
      (paths.length === 2 && paths[0] === 'avistamientos' && paths[1] === 'nuevo') ||
      (paths[0] === 'mis-avistamientos' &&
        id(paths[1]) &&
        (paths.length === 2 || (paths.length === 3 && paths[2] === 'editar')));
    return allowed || adminAllowed ? router.serializeUrl(tree) : undefined;
  } catch {
    return undefined;
  }
}

export const requireDemoSession: CanActivateFn = (_route, state) => {
  const env = inject(APP_ENVIRONMENT),
    demo = inject(DemoSessionService),
    router = inject(Router);
  if (demo.isActive()) return demo.isAdmin() ? router.parseUrl('/admin/dashboard') : true;
  if (realAuthAllowed(env)) {
    const auth = inject(AuthService);
    return auth.ensureReady().then(() => {
      if (!auth.isActive()) return loginDestination(state.url, router);
      // Local legacy data is never attributed to a real identity during transition.
      if (
        !/^\/(home|perfil|mapa)(?:[?#]|$)/.test(state.url) &&
        !/^\/aves(?:\/[a-z0-9-]+)?(?:[?#]|$)/.test(state.url)
      )
        return router.createUrlTree(['/home'], { queryParams: { feature: 'pending' } });
      return true;
    });
  }
  const session = inject(SESSION_ACCESS);
  if (demoAccessAllowed(env) && session.isActive())
    return session.isAdmin?.() ? router.parseUrl('/admin/dashboard') : true;
  return loginDestination(state.url, router);
};
function loginDestination(url: string, router: Router) {
  return router.createUrlTree(['/login'], {
    queryParams: { returnTo: demoReturnDestination(url, router) },
  });
}
export const demoGuestOnly: CanActivateFn = () => {
  const env = inject(APP_ENVIRONMENT),
    router = inject(Router),
    demo = inject(DemoSessionService);
  // Login remains reachable to explicitly switch between real and demo sessions.
  if (demoAccessAllowed(env) && realAuthAllowed(env)) return true;
  if (demo.isActive()) return router.parseUrl(demo.isAdmin() ? '/admin/dashboard' : '/home');
  if (realAuthAllowed(env)) {
    const auth = inject(AuthService);
    return auth
      .ensureReady()
      .then(() =>
        auth.isActive() ? router.parseUrl(auth.isAdmin() ? '/admin/usuarios' : '/home') : true,
      );
  }
  const session = inject(SESSION_ACCESS);
  return session.isAdmin?.()
    ? router.parseUrl('/admin/dashboard')
    : session.isActive()
      ? router.parseUrl('/home')
      : true;
};
/** Demo flags only select local screens. Real access is authorized by NestJS. */
export const requireAdminDemo: CanActivateFn = (_route, state) => {
  const env = inject(APP_ENVIRONMENT),
    router = inject(Router),
    demo = inject(DemoSessionService);
  if (demo.isActive()) return demo.isAdmin() ? true : router.parseUrl('/home');
  if (realAuthAllowed(env)) {
    const auth = inject(AuthService);
    return auth.ensureReady().then(async () => {
      if (!auth.isActive()) return loginDestination(state.url, router);
      if (!auth.isAdmin()) return router.parseUrl('/home');
      try {
        await auth.api('admin-access');
        return true;
      } catch {
        return router.parseUrl('/home');
      }
    });
  }
  const session = inject(SESSION_ACCESS);
  if (demoAccessAllowed(env) && session.isAdmin?.()) return true;
  if (demoAccessAllowed(env) && session.isActive()) return router.parseUrl('/home');
  return loginDestination(state.url, router);
};
