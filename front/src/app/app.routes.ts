import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'BirdEx · Descubre las aves de Chile',
    loadComponent: () => import('./pages/home-page/home-page').then((m) => m.HomePage),
  },
  {
    path: 'aves',
    title: 'Aves de Chile · BirdEx',
    loadComponent: () =>
      import('./features/catalog/pages/catalog-page/catalog-page').then((m) => m.CatalogPage),
  },
  {
    path: 'aves/:id',
    title: 'Ficha de especie · BirdEx',
    loadComponent: () =>
      import('./features/catalog/pages/bird-detail-page/bird-detail-page').then(
        (m) => m.BirdDetailPage,
      ),
  },
  {
    path: 'mapa',
    title: 'Explorar mapa · BirdEx',
    loadComponent: () => import('./features/map/pages/map-page/map-page').then((m) => m.MapPage),
  },
  {
    path: 'mi-birdex',
    title: 'Mi BirdEx · BirdEx',
    loadComponent: () =>
      import('./features/collection/pages/collection-page/collection-page').then(
        (m) => m.CollectionPage,
      ),
  },
  {
    path: 'avistamientos/nuevo',
    title: 'Registrar avistamiento · BirdEx',
    loadComponent: () =>
      import('./features/sightings/pages/sighting-editor-page/sighting-editor-page').then(
        (m) => m.SightingEditorPage,
      ),
  },
  {
    path: 'mis-avistamientos',
    title: 'Mis avistamientos · BirdEx',
    loadComponent: () =>
      import('./features/sightings/pages/sightings-history-page/sightings-history-page').then(
        (m) => m.SightingsHistoryPage,
      ),
  },
  {
    path: 'mis-avistamientos/:id/editar',
    title: 'Editar avistamiento · BirdEx',
    loadComponent: () =>
      import('./features/sightings/pages/sighting-editor-page/sighting-editor-page').then(
        (m) => m.SightingEditorPage,
      ),
  },
  {
    path: 'mis-avistamientos/:id',
    title: 'Avistamiento personal · BirdEx',
    loadComponent: () =>
      import('./features/sightings/pages/sighting-detail-page/sighting-detail-page').then(
        (m) => m.SightingDetailPage,
      ),
  },
  {
    path: '**',
    title: 'Página no encontrada · BirdEx',
    loadComponent: () =>
      import('./pages/not-found-page/not-found-page').then((m) => m.NotFoundPage),
  },
];
