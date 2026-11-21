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
  it('shows both buttons and opens only the local users UI with an observer session', async () => {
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
    expect(TestBed.inject(Router).url).toBe('/admin/usuarios');
    expect(TestBed.inject(DemoSessionService).isActive()).toBe(true);
    expect(TestBed.inject(DemoSessionService).isAdmin()).toBe(false);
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
    'does not follow a blocked return destination %s',
    async (path) => {
      configure();
      const h = await RouterTestingHarness.create(`/login?returnTo=${encodeURIComponent(path)}`);
      await enter(h);
      expect(TestBed.inject(Router).url).toBe('/admin/usuarios');
      const guarded = await TestBed.runInInjectionContext(() =>
        requireAdminDemo({} as ActivatedRouteSnapshot, { url: path } as RouterStateSnapshot),
      );
      expect(TestBed.inject(Router).serializeUrl(guarded as ReturnType<Router['parseUrl']>)).toBe(
        '/login',
      );
      expect(fetch).not.toHaveBeenCalled();
    },
  );
  it('offers only Users in both sidebars and sends the logo to that permitted route', async () => {
    configure();
    const h = await RouterTestingHarness.create('/login');
    await enter(h);
    const links = Array.from(h.routeNativeElement!.querySelectorAll('app-admin-navigation nav a'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/admin/usuarios',
      '/admin/usuarios',
    ]);
    expect(h.routeNativeElement!.querySelector('.admin-sidebar .brand')?.getAttribute('href')).toBe(
      '/admin/usuarios',
    );
    expect(
      Array.from(h.routeNativeElement!.querySelectorAll('a[href^="/admin/"]')).every(
        (a) =>
          a.getAttribute('href') === '/admin/usuarios' ||
          a.getAttribute('href')?.startsWith('/admin/usuarios/'),
      ),
    ).toBe(true);
  });
  it('hides the secondary button when production demo access is not explicitly enabled', async () => {
    configure({ demoAccessEnabled: false, adminDemoEnabled: true });
    const h = await RouterTestingHarness.create('/login');
    expect(h.routeNativeElement!.querySelector('.admin-entry')).toBeNull();
    await h.navigateByUrl('/admin/usuarios');
    expect(TestBed.inject(Router).url).toContain('/login');
  });
  it('keeps the existing full local administrative demo', async () => {
    configure({ production: false, demoAccessEnabled: false, adminDemoEnabled: true });
    const h = await RouterTestingHarness.create('/login');
    expect(h.routeNativeElement!.querySelector('.admin-entry')?.textContent).toContain(
      'Acceder como administrador',
    );
    await enter(h);
    expect(TestBed.inject(Router).url).toBe('/admin/dashboard');
    expect(TestBed.inject(DemoSessionService).isAdmin()).toBe(true);
    expect(h.routeNativeElement!.querySelectorAll('.admin-sidebar nav a')).toHaveLength(5);
  });
  it('does not offer the demo entry or allow guest administrative access in real mode', async () => {
    configure({ mode: 'real', demoAccessEnabled: true, adminDemoEnabled: true });
    const h = await RouterTestingHarness.create('/login');
    expect(h.routeNativeElement!.querySelector('.admin-entry')).toBeNull();
    expect(h.routeNativeElement!.querySelector('input[type="email"]')).not.toBeNull();
    await h.navigateByUrl('/admin/usuarios');
    expect(TestBed.inject(Router).url).toBe('/login');
    expect(TestBed.inject(DemoSessionService).isActive()).toBe(false);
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
