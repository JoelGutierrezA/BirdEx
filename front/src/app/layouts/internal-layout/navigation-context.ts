import { Injectable, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';

export const INTERNAL_SECTIONS = [
  {
    id: 'home',
    path: '/home',
    label: 'Home',
    mobileLabel: 'Home',
    image: 'assets/Iconos/Icono%20Home.png',
    prefixes: ['/home', '/comunidad'],
  },
  {
    id: 'collection',
    path: '/mi-birdex',
    label: 'Mi colección',
    mobileLabel: 'Colección',
    image: 'assets/Iconos/Icono%20Mi%20BirdEx.png',
    prefixes: ['/mi-birdex', '/avistamientos', '/mis-avistamientos'],
  },
  {
    id: 'profile',
    path: '/perfil',
    label: 'Perfil',
    mobileLabel: 'Perfil',
    image: 'assets/Iconos/Icono%20Mi%20Perfil.png',
    prefixes: ['/perfil'],
  },
  {
    id: 'maps',
    path: '/mapa',
    label: 'Mapas',
    mobileLabel: 'Mapas',
    image: 'assets/Iconos/Icono%20Mapa.png',
    prefixes: ['/mapa'],
  },
  {
    id: 'catalog',
    path: '/aves',
    label: 'Catálogo',
    mobileLabel: 'Catálogo',
    image: 'assets/Iconos/Icono%20Catalogo.png',
    prefixes: ['/aves'],
  },
] as const;

@Injectable({ providedIn: 'root' })
export class NavigationContext {
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  readonly section = computed(() => {
    const path = this.url().split(/[?#]/)[0];
    if (path === '/configuracion') return { id: 'settings', label: 'Configuración' } as const;
    return INTERNAL_SECTIONS.find((section) =>
      section.prefixes.some((prefix) => path === prefix || path.startsWith(prefix + '/')),
    );
  });
}
