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
    title: 'Explorar mapa · Próximamente · BirdEx',
    data: {
      feature: 'Explorar mapa',
      message: 'La exploración geográfica estará disponible en próximas etapas.',
    },
    loadComponent: () =>
      import('./pages/coming-soon-page/coming-soon-page').then((m) => m.ComingSoonPage),
  },
  {
    path: 'mi-birdex',
    title: 'Mi BirdEx · Próximamente · BirdEx',
    data: {
      feature: 'Mi BirdEx',
      message: 'Tu espacio personal de descubrimientos estará disponible en próximas etapas.',
    },
    loadComponent: () =>
      import('./pages/coming-soon-page/coming-soon-page').then((m) => m.ComingSoonPage),
  },
  {
    path: '**',
    title: 'Página no encontrada · BirdEx',
    loadComponent: () =>
      import('./pages/not-found-page/not-found-page').then((m) => m.NotFoundPage),
  },
];
