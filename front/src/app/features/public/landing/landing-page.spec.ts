import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../app.routes';
import { PHOTOS } from '../../../shared/catalog/data/photos.mock';
import { SESSION_ACCESS } from '../../../shared/session/demo-session.service';

describe('Public landing and shared header', () => {
  let active: ReturnType<typeof signal<boolean>>, admin: ReturnType<typeof signal<boolean>>;
  beforeEach(() => {
    active = signal(false);
    admin = signal(false);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        {
          provide: SESSION_ACCESS,
          useValue: {
            isActive: active,
            isAdmin: admin,
            storageAvailable: signal(true),
            end: () => undefined,
          },
        },
      ],
    });
  });
  async function settle(h: RouterTestingHarness) {
    await h.fixture.whenStable();
    h.detectChanges();
  }
  it.each(['/', '/login', '/registro', '/terminos-y-condiciones', '/politica-de-privacidad'])(
    'uses one shared public header and the existing footer at %s',
    async (path) => {
      const h = await RouterTestingHarness.create(path);
      await settle(h);
      const root = h.routeNativeElement!;
      expect(root.tagName.toLowerCase()).toBe('app-public-layout');
      expect(root.querySelectorAll('app-public-header')).toHaveLength(1);
      expect(root.querySelectorAll('app-brand-footer')).toHaveLength(1);
      expect(root.querySelectorAll('main')).toHaveLength(1);
      const header = root.querySelector('app-public-header')!;
      expect(header.querySelectorAll('a')).toHaveLength(3);
      expect(header.querySelector('.public-brand')?.getAttribute('href')).toBe('/');
      expect(header.querySelector('img')?.getAttribute('src')).toBe('assets/Logo%20BirdEx%20S.png');
      expect(header.querySelector('a.login-link')?.getAttribute('href')).toBe('/login');
      expect(header.querySelector('a.register-link')?.getAttribute('href')).toBe('/registro');
      if (path === '/login' || path === '/registro')
        expect(header.querySelector('a[aria-current="page"]')?.getAttribute('href')).toBe(path);
      expect(
        root.querySelector('app-internal-layout,app-sidebar,app-bottom-navigation'),
      ).toBeNull();
      for (const link of header.querySelectorAll<HTMLAnchorElement>('a')) {
        expect(link.tabIndex).toBe(0);
        expect(link.getAttribute('aria-label') || link.textContent?.trim()).toBeTruthy();
      }
    },
  );
  it('presents four concise introduction blocks and a final invitation using local attributed photographs, without forms or maps', async () => {
    const h = await RouterTestingHarness.create('/');
    await settle(h);
    const main = h.routeNativeElement!.querySelector('main')!;
    expect(main.querySelector('h1')?.textContent).toBe('Descubre, explora y colecciona aves.');
    expect(main.querySelectorAll(':scope > section')).toHaveLength(5);
    for (const title of [
      'Conoce las aves que nos rodean',
      'Explora cada descubrimiento',
      'Cada encuentro cuenta',
      'Tu próxima aventura comienza aquí',
    ])
      expect(main.textContent).toContain(title);
    expect(main.querySelector('form,input,app-map-canvas,canvas')).toBeNull();
    expect(main.textContent).toContain('ficticios');
    const images = main.querySelectorAll<HTMLImageElement>('app-bird-image img');
    expect(images).toHaveLength(2);
    expect(images[0].getAttribute('src')).toBe(PHOTOS['chucao'].src);
    expect(images[1].getAttribute('src')).toBe(PHOTOS['siete-colores'].src);
    expect(images[0].getAttribute('loading')).toBe('eager');
    expect(images[1].getAttribute('loading')).toBe('lazy');
    for (const img of images) {
      expect(img.alt).toBeTruthy();
      expect(Number(img.getAttribute('width'))).toBeGreaterThanOrEqual(1280);
    }
    const credits = main.querySelectorAll('app-photo-credit');
    expect(credits).toHaveLength(2);
    expect(credits[0].textContent).toContain(PHOTOS['chucao'].author);
    expect(credits[1].textContent).toContain(PHOTOS['siete-colores'].license);
    const content = main as HTMLElement;
    content.scrollIntoView = vi.fn();
    h.routeNativeElement!.querySelector<HTMLAnchorElement>('.skip-link')!.click();
    expect(document.activeElement).toBe(content);
  });
  it.each([
    ['.hero-actions .button', '/registro'],
    ['.hero-actions .secondary-action', '/login'],
    ['.final-invitation .button', '/registro'],
  ])('navigates from %s to %s', async (selector, path) => {
    const h = await RouterTestingHarness.create('/');
    await settle(h);
    h.routeNativeElement!.querySelector<HTMLAnchorElement>(selector)!.click();
    await settle(h);
    expect(TestBed.inject(Router).url).toBe(path);
  });
  it.each(['observer', 'admin'])(
    'keeps the public landing accessible for an active %s session',
    async (mode) => {
      active.set(true);
      admin.set(mode === 'admin');
      const h = await RouterTestingHarness.create('/');
      await settle(h);
      expect(TestBed.inject(Router).url).toBe('/');
      expect(h.routeNativeElement!.querySelector('app-landing-page')).toBeTruthy();
    },
  );
  it('keeps existing internal return destinations through header links, and the official logo returns to the landing', async () => {
    const h = await RouterTestingHarness.create('/login?returnTo=%2Faves%2Fchucao');
    await settle(h);
    h.routeNativeElement!.querySelector<HTMLAnchorElement>(
      'app-public-header .register-link',
    )!.click();
    await settle(h);
    expect(
      TestBed.inject(Router).parseUrl(TestBed.inject(Router).url).queryParams['returnTo'],
    ).toBe('/aves/chucao');
    h.routeNativeElement!.querySelector<HTMLAnchorElement>(
      'app-public-header .login-link',
    )!.click();
    await settle(h);
    expect(TestBed.inject(Router).url).toContain('/login?returnTo=');
    h.routeNativeElement!.querySelector<HTMLAnchorElement>(
      'app-public-header .public-brand',
    )!.click();
    await settle(h);
    expect(TestBed.inject(Router).url).toBe('/');
    expect(h.routeNativeElement!.querySelector('app-landing-page')).toBeTruthy();
  });
});
