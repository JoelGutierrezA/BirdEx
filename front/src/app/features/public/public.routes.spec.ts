import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { DemoSessionService } from '../../shared/session/demo-session.service';

describe('Public routes and separate application layouts', () => {
  let active: ReturnType<typeof signal<boolean>>, admin: ReturnType<typeof signal<boolean>>;
  beforeEach(() => {
    active = signal(false);
    admin = signal(false);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        {
          provide: DemoSessionService,
          useValue: {
            isActive: active,
            isAdmin: admin,
            storageAvailable: signal(true),
            start: (mode = 'observer') => {
              active.set(true);
              admin.set(mode === 'admin');
            },
            end: () => {
              active.set(false);
              admin.set(false);
            },
          },
        },
      ],
    });
  });
  it.each(['/login', '/registro'])(
    'opens %s publicly in its own layout with a single footer',
    async (url) => {
      const harness = await RouterTestingHarness.create(url);
      const root = harness.routeNativeElement!;
      expect(root.tagName.toLowerCase()).toBe('app-public-layout');
      expect(root.querySelectorAll('main')).toHaveLength(1);
      expect(root.querySelectorAll('app-brand-footer')).toHaveLength(1);
      expect(
        root.querySelector(
          'app-internal-layout, app-admin-layout, app-sidebar, app-bottom-navigation',
        ),
      ).toBeNull();
      expect(TestBed.inject(Router).url).toBe(url);
      expect(active()).toBe(false);
      const footer = root.querySelector('.public-footer')!;
      expect(footer.querySelector('.public-slogan')?.textContent).toBe(
        'Observa, registra y comparte.',
      );
      expect(footer.querySelector('img')?.getAttribute('src')).toBe('assets/Logo%20BirdEx%20S.png');
      expect(Array.from(footer.querySelectorAll('h2'), (heading) => heading.textContent)).toEqual([
        'Acceso',
        'Información',
      ]);
      expect(
        footer.querySelectorAll(
          '[role="img"][aria-label="Instagram"], [role="img"][aria-label="Facebook"]',
        ),
      ).toHaveLength(2);
      expect(footer.querySelector('hr')).toBeNull();
      expect(footer.textContent).toContain('© 2026 BirdEx. Todos los derechos reservados.');
      expect(footer.querySelector('.public-footer-bottom strong')?.textContent).toBe('MiraiTech');
      expect(footer.textContent).not.toContain('Observa con respeto');
      for (const href of [
        '/login',
        '/registro',
        '/terminos-y-condiciones',
        '/politica-de-privacidad',
      ])
        expect(footer.querySelector('a[href="' + href + '"]')).toBeTruthy();
      const destination = url === '/login' ? '/registro' : '/login';
      footer.querySelector<HTMLAnchorElement>('a[href="' + destination + '"]')!.click();
      await harness.fixture.whenStable();
      expect(TestBed.inject(Router).url).toBe(destination);
    },
  );
  it.each([
    [
      '/aves/chucao?from=map#species-title',
      '.demo-entry',
      '/aves/chucao?from=map#species-title',
      false,
    ],
    ['/admin/aves/chucao/editar', '.admin-entry', '/admin/aves/chucao/editar', true],
  ])(
    'keeps the internal destination %s through login and registration',
    async (destination, button, expected, isAdmin) => {
      const harness = await RouterTestingHarness.create(
        '/login?returnTo=' + encodeURIComponent(destination),
      );
      const router = TestBed.inject(Router);
      harness.routeNativeElement!.querySelector<HTMLAnchorElement>('a[href^="/registro"]')!.click();
      await vi.waitFor(() => expect(router.url.startsWith('/registro?')).toBe(true));
      await harness.fixture.whenStable();
      expect(router.parseUrl(router.url).queryParams['returnTo']).toBe(destination);
      harness.routeNativeElement!.querySelector<HTMLAnchorElement>('.login-note a')!.click();
      await vi.waitFor(() => expect(router.url.startsWith('/login?')).toBe(true));
      await harness.fixture.whenStable();
      harness.routeNativeElement!.querySelector<HTMLButtonElement>(button)!.click();
      await vi.waitFor(() => expect(router.url).toBe(expected));
      await harness.fixture.whenStable();
      expect(admin()).toBe(isAdmin);
      expect(harness.routeNativeElement!.querySelectorAll('app-brand-footer')).toHaveLength(
        isAdmin ? 0 : 1,
      );
      expect(harness.routeNativeElement!.tagName.toLowerCase()).toBe(
        isAdmin ? 'app-admin-layout' : 'app-internal-layout',
      );
    },
  );
  it.each(['/login', '/registro'])('redirects an observer from %s to Home', async (url) => {
    active.set(true);
    await RouterTestingHarness.create(url);
    expect(TestBed.inject(Router).url).toBe('/home');
  });
  it.each(['/login', '/registro'])(
    'redirects an administrator from %s to their dashboard',
    async (url) => {
      active.set(true);
      admin.set(true);
      await RouterTestingHarness.create(url);
      expect(TestBed.inject(Router).url).toBe('/admin/dashboard');
    },
  );
  it.each(['https://example.test', '//example.test', '/registro'])(
    'does not propagate unsafe or public returnTo %s',
    async (destination) => {
      const harness = await RouterTestingHarness.create(
        '/registro?returnTo=' + encodeURIComponent(destination),
      );
      expect(
        harness
          .routeNativeElement!.querySelector<HTMLAnchorElement>('.login-note a')!
          .getAttribute('href'),
      ).toBe('/login');
    },
  );
  it('preserves skip-to-content focus on registration without adding a fragment navigation', async () => {
    const harness = await RouterTestingHarness.create('/registro');
    const main = harness.routeNativeElement!.querySelector<HTMLElement>('main')!;
    main.scrollIntoView = vi.fn();
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('.skip-link')!.click();
    expect(document.activeElement).toBe(main);
    expect(TestBed.inject(Router).url).toBe('/registro');
  });
});
