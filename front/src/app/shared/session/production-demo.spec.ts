import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import {
  provideRouter,
  Router,
  type ActivatedRouteSnapshot,
  type RouterStateSnapshot,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { routes } from '../../app.routes';
import { APP_ENVIRONMENT } from '../config/app-environment';
import { DemoSessionService, DEMO_SESSION_KEY } from './demo-session.service';
import { requireDemoSession } from './demo-session.guards';
import { AuthService, SUPABASE_CLIENT } from '../auth/auth.service';
import { COLLECTION_STORAGE } from '../../features/private/collection/services/collection.service';
import { SIGHTING_REPOSITORY } from '../../features/private/sightings/services/sightings.service';

describe('Explicitly enabled published observer demonstration', () => {
  const sdk = { auth: { getSession: vi.fn(), signInWithPassword: vi.fn(), signUp: vi.fn() } };
  beforeEach(() => {
    sessionStorage.removeItem(DEMO_SESSION_KEY);
    vi.clearAllMocks();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('No external API allowed in demo')));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: APP_ENVIRONMENT,
          useValue: {
            production: true,
            mode: 'demo',
            demoAccessEnabled: true,
            adminDemoEnabled: true,
            apiBaseUrl: 'https://api.example.test/api',
            supabaseUrl: 'https://test.supabase.co',
            supabasePublishableKey: 'sb_publishable_test',
          },
        },
        { provide: SUPABASE_CLIENT, useValue: sdk },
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
  });
  afterEach(() => {
    sessionStorage.removeItem(DEMO_SESSION_KEY);
    vi.unstubAllGlobals();
  });
  it('opens Home from the existing button without credentials, then closes the session', async () => {
    const harness = await RouterTestingHarness.create('/login');
    harness.detectChanges();
    expect(
      harness.routeNativeElement!.querySelector('input[type="email"],input[type="password"]'),
    ).toBeNull();
    expect(harness.routeNativeElement!.textContent).not.toContain('Modo demostración');
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('.demo-entry')!.click();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/home'));
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(DemoSessionService).isActive()).toBe(true);
    expect(harness.routeNativeElement!.textContent).not.toContain('Modo demostración');
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('.logout-button')!.click();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/login'));
    expect(TestBed.inject(DemoSessionService).isActive()).toBe(false);
    expect(sdk.auth.getSession).not.toHaveBeenCalled();
    expect(sdk.auth.signInWithPassword).not.toHaveBeenCalled();
    expect(sdk.auth.signUp).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each([
    '/home',
    '/aves',
    '/mapa',
    '/mi-birdex',
    '/perfil',
    '/avistamientos/nuevo',
    '/mis-avistamientos',
    '/comunidad/avistamientos',
  ])('keeps existing demo navigation to %s', async (url) => {
    TestBed.inject(DemoSessionService).start();
    const result = await TestBed.runInInjectionContext(() =>
      requireDemoSession({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    );
    expect(result).toBe(true);
  });
  it('restores a local demo admin flag without granting a real identity', async () => {
    sessionStorage.setItem(DEMO_SESSION_KEY, 'admin');
    await RouterTestingHarness.create('/admin/dashboard');
    expect(TestBed.inject(Router).url).toBe('/admin/dashboard');
    expect(TestBed.inject(DemoSessionService).isAdmin()).toBe(true);
    expect(TestBed.inject(AuthService).isAdmin()).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('does not use real-account APIs or Supabase SDK from demo mode', async () => {
    const auth = TestBed.inject(AuthService);
    await auth.ready;
    await expect(auth.api('profile', 'PATCH', { publicName: 'demo' })).rejects.toThrow(
      'demostración',
    );
    await expect(auth.signIn('unused@example.test', 'not-sent')).rejects.toThrow();
    expect(auth.identity()).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    expect(sdk.auth.signInWithPassword).not.toHaveBeenCalled();
  });
});
