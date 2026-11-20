import { Routes } from '@angular/router';
import {
  demoGuestOnly,
  requireAdminDemo,
  requireDemoSession,
} from './shared/session/demo-session.guards';
export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./layouts/public-layout/public-layout').then((m) => m.PublicLayout),
    children: [
      {
        path: 'auth/callback',
        title: 'Confirmar cuenta - BirdEx',
        loadComponent: () =>
          import('./features/public/auth-callback/auth-callback-page').then(
            (m) => m.AuthCallbackPage,
          ),
      },
      {
        path: 'restablecer-contrasena',
        title: 'Restablecer contrasena - BirdEx',
        loadComponent: () =>
          import('./features/public/password-reset/password-reset-page').then(
            (m) => m.PasswordResetPage,
          ),
      },
      {
        path: '',
        pathMatch: 'full',
        title: 'BirdEx · Descubre, explora y colecciona aves',
        loadComponent: () =>
          import('./features/public/landing/landing-page').then((m) => m.LandingPage),
      },
      {
        path: 'recuperar-contrasena',
        title: 'Recuperar contraseña · BirdEx',
        loadComponent: () =>
          import('./features/public/password-recovery/password-recovery-page').then(
            (m) => m.PasswordRecoveryPage,
          ),
      },
      {
        path: 'terminos-y-condiciones',
        title: 'Términos y Condiciones · BirdEx',
        data: { legalDocument: 'terms' },
        loadComponent: () => import('./features/public/legal/legal-page').then((m) => m.LegalPage),
      },
      {
        path: 'politica-de-privacidad',
        title: 'Política de Privacidad · BirdEx',
        data: { legalDocument: 'privacy' },
        loadComponent: () => import('./features/public/legal/legal-page').then((m) => m.LegalPage),
      },
    ],
  },
  {
    path: '',
    canActivateChild: [demoGuestOnly],
    loadComponent: () =>
      import('./layouts/public-layout/public-layout').then((m) => m.PublicLayout),
    children: [
      {
        path: 'login',
        title: 'Bienvenido a BirdEx',
        loadComponent: () => import('./features/public/login/login-page').then((m) => m.LoginPage),
      },
      {
        path: 'registro',
        title: 'Crea tu cuenta · BirdEx',
        loadComponent: () =>
          import('./features/public/register/register-page').then((m) => m.RegisterPage),
      },
    ],
  },
  {
    path: 'admin',
    canActivate: [requireAdminDemo],
    canActivateChild: [requireAdminDemo],
    loadComponent: () => import('./layouts/admin-layout/admin-layout').then((m) => m.AdminLayout),
    loadChildren: () => import('./features/private/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: '',
    canActivate: [requireDemoSession],
    canActivateChild: [requireDemoSession],
    loadComponent: () =>
      import('./layouts/internal-layout/internal-layout').then((m) => m.InternalLayout),
    children: [
      {
        path: 'comunidad/avistamientos',
        title: 'Avistamientos comunitarios · BirdEx',
        loadComponent: () =>
          import('./features/private/community/pages/community-explorer-page/community-explorer-page').then(
            (m) => m.CommunityExplorerPage,
          ),
      },
      {
        path: 'configuracion',
        title: 'Configuración · BirdEx',
        loadComponent: () =>
          import('./features/private/settings/pages/settings-page/settings-page').then(
            (m) => m.SettingsPage,
          ),
      },
      {
        path: 'home',
        title: 'Home · BirdEx',
        loadComponent: () => import('./features/private/home/home-page').then((m) => m.HomePage),
      },
      {
        path: 'perfil',
        title: 'Perfil · BirdEx',
        loadComponent: () =>
          import('./features/private/profile/profile-page').then((m) => m.ProfilePage),
      },
      {
        path: 'perfil/vista-publica',
        title: 'Vista previa pública · BirdEx',
        data: { preview: true },
        loadComponent: () =>
          import('./features/private/community/pages/observer-page/observer-page').then(
            (m) => m.ObserverPage,
          ),
      },
      {
        path: 'observadores/:id',
        title: 'Observador · BirdEx',
        loadComponent: () =>
          import('./features/private/community/pages/observer-page/observer-page').then(
            (m) => m.ObserverPage,
          ),
      },
      {
        path: 'aves',
        title: 'Aves de Chile · BirdEx',
        loadComponent: () =>
          import('./features/private/catalog/pages/catalog-page/catalog-page').then(
            (m) => m.CatalogPage,
          ),
      },
      {
        path: 'aves/:id',
        title: 'Ficha de especie · BirdEx',
        loadComponent: () =>
          import('./features/private/catalog/pages/bird-detail-page/bird-detail-page').then(
            (m) => m.BirdDetailPage,
          ),
      },
      {
        path: 'mapa',
        title: 'Explorar mapa · BirdEx',
        loadComponent: () =>
          import('./features/private/map/pages/map-page/map-page').then((m) => m.MapPage),
      },
      {
        path: 'mi-birdex',
        title: 'Mi BirdEx · BirdEx',
        loadComponent: () =>
          import('./features/private/collection/pages/collection-page/collection-page').then(
            (m) => m.CollectionPage,
          ),
      },
      {
        path: 'avistamientos/nuevo',
        title: 'Registrar avistamiento · BirdEx',
        loadComponent: () =>
          import('./features/private/sightings/pages/sighting-editor-page/sighting-editor-page').then(
            (m) => m.SightingEditorPage,
          ),
      },
      {
        path: 'mis-avistamientos',
        title: 'Mis avistamientos · BirdEx',
        loadComponent: () =>
          import('./features/private/sightings/pages/sightings-history-page/sightings-history-page').then(
            (m) => m.SightingsHistoryPage,
          ),
      },
      {
        path: 'mis-avistamientos/:id/editar',
        title: 'Editar avistamiento · BirdEx',
        loadComponent: () =>
          import('./features/private/sightings/pages/sighting-editor-page/sighting-editor-page').then(
            (m) => m.SightingEditorPage,
          ),
      },
      {
        path: 'mis-avistamientos/:id',
        title: 'Avistamiento personal · BirdEx',
        loadComponent: () =>
          import('./features/private/sightings/pages/sighting-detail-page/sighting-detail-page').then(
            (m) => m.SightingDetailPage,
          ),
      },
      {
        path: '**',
        title: 'Página no encontrada · BirdEx',
        loadComponent: () =>
          import('./shared/pages/not-found-page/not-found-page').then((m) => m.NotFoundPage),
      },
    ],
  },
];
