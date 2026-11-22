import { Routes, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../../../shared/auth/auth.service';
const sections: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    title: 'Dashboard · Administración BirdEx',
    loadComponent: () => import('./pages/dashboard/admin-dashboard').then((m) => m.AdminDashboard),
  },
  {
    path: 'aves',
    title: 'Catálogo · Administración BirdEx',
    loadComponent: () => import('./pages/birds/admin-birds').then((m) => m.AdminBirds),
  },
  {
    path: 'aves/nueva',
    title: 'Crear especie · Administración BirdEx',
    loadComponent: () => import('./pages/birds/admin-bird-editor').then((m) => m.AdminBirdEditor),
  },
  {
    path: 'aves/:id/editar',
    title: 'Editar especie · Administración BirdEx',
    loadComponent: () => import('./pages/birds/admin-bird-editor').then((m) => m.AdminBirdEditor),
  },
  {
    path: 'aves/:id',
    title: 'Especie · Administración BirdEx',
    loadComponent: () => import('./pages/birds/admin-bird-detail').then((m) => m.AdminBirdDetail),
  },
  {
    path: 'usuarios',
    title: 'Usuarios · Administración BirdEx',
    loadComponent: () => import('./pages/users/admin-users').then((m) => m.AdminUsers),
  },
  {
    path: 'usuarios/:id',
    title: 'Usuario · Administración BirdEx',
    loadComponent: () => import('./pages/users/admin-users').then((m) => m.AdminUsers),
  },
  {
    path: 'avistamientos',
    title: 'Avistamientos · Administración BirdEx',
    loadComponent: () => import('./pages/sightings/admin-sightings').then((m) => m.AdminSightings),
  },
  {
    path: 'ubicaciones',
    title: 'Ubicaciones · Administración BirdEx',
    loadComponent: () => import('./pages/locations/admin-locations').then((m) => m.AdminLocations),
  },
  {
    path: '**',
    title: 'Página no encontrada · Administración BirdEx',
    loadComponent: () =>
      import('../../../shared/pages/not-found-page/not-found-page').then((m) => m.NotFoundPage),
  },
];
// Other admin sections remain demo-only until their own real integration.
export const ADMIN_ROUTES: Routes = sections.map((route) =>
  route.redirectTo
    ? route
    : {
        ...route,
        canActivate: [
          () => {
            const auth = inject(AuthService),
              router = inject(Router);
            return auth.usingRealSession() &&
              !route.path?.startsWith('usuarios') &&
              !route.path?.startsWith('aves')
              ? router.parseUrl('/admin/usuarios')
              : true;
          },
        ],
      },
);
