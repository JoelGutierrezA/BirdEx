import { Routes } from '@angular/router';
export const ADMIN_ROUTES: Routes = [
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
    title: 'Usuarios mock · Administración BirdEx',
    loadComponent: () => import('./pages/users/admin-users').then((m) => m.AdminUsers),
  },
  {
    path: 'usuarios/:id',
    title: 'Usuario mock · Administración BirdEx',
    loadComponent: () => import('./pages/users/admin-users').then((m) => m.AdminUsers),
  },
  {
    path: 'avistamientos',
    title: 'Avistamientos mock · Administración BirdEx',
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
