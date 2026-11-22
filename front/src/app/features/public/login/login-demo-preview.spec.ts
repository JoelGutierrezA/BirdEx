import { TestBed } from '@angular/core/testing';
import {
  provideRouter,
  Router,
  type ActivatedRouteSnapshot,
  type RouterStateSnapshot,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { routes } from '../../../app.routes';
import { APP_ENVIRONMENT, type AppEnvironment } from '../../../shared/config/app-environment';
import { AuthService, SUPABASE_CLIENT } from '../../../shared/auth/auth.service';
import { DEMO_SESSION_KEY, DemoSessionService } from '../../../shared/session/demo-session.service';
import { requireAdminDemo } from '../../../shared/session/demo-session.guards';
import { AdminUsersService } from '../../private/admin/services/admin-users.service';
import { DEMO_ADMIN_USERS_KEY } from '../../private/admin/services/demo-admin-users.service';
import { COLLECTION_STORAGE } from '../../private/collection/services/collection.service';
import { SIGHTING_REPOSITORY } from '../../private/sightings/services/sightings.service';

describe('Login entry for the published administrative users demonstration', () => {
  const sdk = { auth: { getSession: vi.fn(), signInWithPassword: vi.fn(), signUp: vi.fn() } };
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.removeItem(DEMO_SESSION_KEY);
    localStorage.removeItem(DEMO_ADMIN_USERS_KEY);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Error('No real accounts or APIs from demo')));
  });
  afterEach(() => {
    sessionStorage.removeItem(DEMO_SESSION_KEY);
    localStorage.removeItem(DEMO_ADMIN_USERS_KEY);
    vi.unstubAllGlobals();
  });
  function configure(overrides: Partial<AppEnvironment> = {}) {
    const env: AppEnvironment = {
      production: true,
      mode: 'demo',
      demoAccessEnabled: true,
      adminDemoEnabled: false,
      apiBaseUrl: 'https://api.example.test/api',
      supabaseUrl: 'https://test.supabase.co',
      supabasePublishableKey: 'sb_publishable_test',
      ...overrides,
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_ENVIRONMENT, useValue: env },
        { provide: SUPABASE_CLIENT, useValue: env.mode === 'demo' ? sdk : null },
        {
          provide: AdminUsersService,
          useFactory: () => {
            throw Error('Real administrative service must not initialize for this preview');
          },
        },
        {
          provide: COLLECTION_STORAGE,
          useValue: {
            load: () =>
              of({ issue: null, state: { version: 1, discoveredBirdIds: [], collections: [] } }),
            save: () => of(true),
          },
        },
        {
          provide: SIGHTING_REPOSITORY,
          useValue: {
            load: async () => ({ sightings: [], issue: null, cleanupPending: false }),
            getPhoto: async () => undefined,
          },
        },
      ],
    });
  }
  async function enter(h: RouterTestingHarness, selector = '.admin-entry') {
    h.routeNativeElement!.querySelector<HTMLButtonElement>(selector)!.click();
    await h.fixture.whenStable();
    h.detectChanges();
  }
  it('shows both buttons and opens the full local administration with a demo-admin session', async () => {
    configure();
    const h = await RouterTestingHarness.create('/login');
    h.detectChanges();
    expect(h.routeNativeElement!.querySelector('.demo-entry')?.textContent).toContain(
      'Entrar a BirdEx',
    );
    expect(h.routeNativeElement!.querySelector('.admin-entry')?.textContent?.trim()).toBe(
      'Ver administración (demo)',
    );
    expect(
      h.routeNativeElement!.querySelector('input[type="email"],input[type="password"]'),
    ).toBeNull();
    await enter(h);
    expect(TestBed.inject(Router).url).toBe('/admin/dashboard');
    expect(TestBed.inject(DemoSessionService).isActive()).toBe(true);
    expect(TestBed.inject(DemoSessionService).isAdmin()).toBe(true);
    expect(TestBed.inject(AuthService).identity()).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    expect(sdk.auth.getSession).not.toHaveBeenCalled();
    expect(sdk.auth.signUp).not.toHaveBeenCalled();
  });
  it('keeps the normal button directed to Home', async () => {
    configure();
    const h = await RouterTestingHarness.create('/login');
    await enter(h, '.demo-entry');
    expect(TestBed.inject(Router).url).toBe('/home');
    expect(TestBed.inject(DemoSessionService).isAdmin()).toBe(false);
  });
  it('preserves a permitted users detail destination', async () => {
    configure();
    const h = await RouterTestingHarness.create('/login?returnTo=%2Fadmin%2Fusuarios%2Fdemo-sur');
    await enter(h);
    expect(TestBed.inject(Router).url).toBe('/admin/usuarios/demo-sur');
    expect(h.routeNativeElement!.textContent).toContain('Observadora Sur');
  });
  it.each(['/admin/dashboard', '/admin/aves', '/admin/avistamientos', '/admin/ubicaciones'])(
    'opens each administrative destination %s with local data',
    async (path) => {
      configure();
      const h = await RouterTestingHarness.create(`/login?returnTo=${encodeURIComponent(path)}`);
      await enter(h);
      expect(TestBed.inject(Router).url).toBe(path);
      const guarded = await TestBed.runInInjectionContext(() =>
        requireAdminDemo({} as ActivatedRouteSnapshot, { url: path } as RouterStateSnapshot),
      );
      expect(guarded).toBe(true);
      expect(fetch).not.toHaveBeenCalled();
    },
  );
  it('offers all five sections in both sidebars and sends the logo to dashboard', async () => {
    configure();
    const h = await RouterTestingHarness.create('/login');
    await enter(h);
    const expected = [
      '/admin/dashboard',
      '/admin/aves',
      '/admin/usuarios',
      '/admin/avistamientos',
      '/admin/ubicaciones',
    ];
    const links = Array.from(h.routeNativeElement!.querySelectorAll('app-admin-navigation nav a'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual([...expected, ...expected]);
    expect(h.routeNativeElement!.querySelector('.admin-sidebar .brand')?.getAttribute('href')).toBe(
      '/admin/dashboard',
    );
    for (const path of expected) {
      h.routeNativeElement!.querySelector<HTMLAnchorElement>(
        '.admin-sidebar a[href="' + path + '"]',
      )!.click();
      await h.fixture.whenStable();
      h.detectChanges();
      expect(TestBed.inject(Router).url).toBe(path);
    }
    expect(fetch).not.toHaveBeenCalled();
  });
  it('hides the secondary button when production demo access is not explicitly enabled', async () => {
    configure({ demoAccessEnabled: false, adminDemoEnabled: true });
    const h = await RouterTestingHarness.create('/login');
    expect(h.routeNativeElement!.querySelector('.admin-entry')).toBeNull();
    await h.navigateByUrl('/admin/usuarios');
    expect(TestBed.inject(Router).url).toContain('/login');
  });
  it('keeps the existing full local administrative demo', async () => {
    configure({ production: false, demoAccessEnabled: true, adminDemoEnabled: true });
    const h = await RouterTestingHarness.create('/login');
    expect(h.routeNativeElement!.querySelector('.admin-entry')?.textContent).toContain(
      'Ver administración (demo)',
    );
    await enter(h);
    expect(TestBed.inject(Router).url).toBe('/admin/dashboard');
    expect(TestBed.inject(DemoSessionService).isAdmin()).toBe(true);
    expect(h.routeNativeElement!.querySelectorAll('.admin-sidebar nav a')).toHaveLength(5);
  });
  it('offers real credentials and both demo choices in a hybrid deployment', async () => {
    configure({ mode: 'real', demoAccessEnabled: true, adminDemoEnabled: true });
    const h = await RouterTestingHarness.create('/login');
    expect(h.routeNativeElement!.querySelector('.admin-entry')).not.toBeNull();
    expect(h.routeNativeElement!.querySelector('input[type="email"]')).not.toBeNull();
    await h.navigateByUrl('/admin/usuarios');
    expect(TestBed.inject(Router).url).toContain('/login');
    expect(TestBed.inject(DemoSessionService).isActive()).toBe(false);
    vi.mocked(fetch).mockClear();
    await enter(h);
    expect(TestBed.inject(Router).url).toBe('/admin/usuarios');
    expect(TestBed.inject(AuthService).isAdmin()).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each([
    '/admin/aves/nueva',
    '/admin/aves/chucao',
    '/admin/aves/chucao/editar',
    '/admin/usuarios/demo-sur',
  ])('restores an administrative deep link %s in production', async (path) => {
    configure();
    const h = await RouterTestingHarness.create(path);
    expect(TestBed.inject(Router).url).toContain('/login');
    await enter(h);
    expect(TestBed.inject(Router).url).toBe(path);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('keeps an observer out of every administrative page', async () => {
    configure();
    TestBed.inject(DemoSessionService).start('observer');
    const h = await RouterTestingHarness.create('/admin/usuarios');
    expect(TestBed.inject(Router).url).toBe('/home');
    await h.navigateByUrl('/admin/aves/chucao/editar');
    expect(TestBed.inject(Router).url).toBe('/home');
    expect(fetch).not.toHaveBeenCalled();
  });
  it('uses the requested label locally with the explicit demo flag while preserving local admin access', async () => {
    configure({ production: false, demoAccessEnabled: true, adminDemoEnabled: true });
    const h = await RouterTestingHarness.create('/login');
    expect(h.routeNativeElement!.querySelector('.admin-entry')?.textContent?.trim()).toBe(
      'Ver administración (demo)',
    );
    await enter(h);
    expect(TestBed.inject(Router).url).toBe('/admin/dashboard');
    expect(TestBed.inject(DemoSessionService).isAdmin()).toBe(true);
  });
});
