import { inject } from '@angular/core';
import { CanActivateFn, PRIMARY_OUTLET, Router } from '@angular/router';
import { SESSION_ACCESS } from './demo-session.service';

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
    return allowed ? router.serializeUrl(tree) : undefined;
  } catch {
    return undefined;
  }
}

export const requireDemoSession: CanActivateFn = (_route, state) => {
  if (inject(SESSION_ACCESS).isActive()) return true;
  const router = inject(Router);
  return router.createUrlTree(['/login'], {
    queryParams: { returnTo: demoReturnDestination(state.url, router) },
  });
};

export const demoGuestOnly: CanActivateFn = () =>
  inject(SESSION_ACCESS).isActive() ? inject(Router).parseUrl('/home') : true;
