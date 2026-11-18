import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { DemoSessionService } from './demo-session.service';
import { demoReturnDestination } from './demo-session.guards';

describe('Demo routing and return destinations', () => {
  let active: ReturnType<typeof signal<boolean>>;
  beforeEach(() => {
    active = signal(false);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        {
          provide: DemoSessionService,
          useValue: {
            isActive: active.asReadonly(),
            storageAvailable: signal(true),
            start: () => active.set(true),
            end: () => active.set(false),
          },
        },
      ],
    });
  });
  it('keeps the landing public while preserving the login redirect for active sessions', async () => {
    const harness = await RouterTestingHarness.create('/');
    const router = TestBed.inject(Router);
    expect(router.url).toBe('/');
    active.set(true);
    await harness.navigateByUrl('/');
    expect(router.url).toBe('/');
    await harness.navigateByUrl('/login');
    expect(router.url).toBe('/home');
  });
  it.each([
    '/home',
    '/perfil',
    '/configuracion',
    '/mi-birdex',
    '/mapa',
    '/aves',
    '/aves/chucao',
    '/avistamientos/nuevo',
    '/mis-avistamientos',
    '/mis-avistamientos/s1',
    '/mis-avistamientos/s1/editar',
  ])('redirects a guest requesting %s', async (path) => {
    await RouterTestingHarness.create(path);
    const router = TestBed.inject(Router);
    expect(router.url.startsWith('/login?')).toBe(true);
    expect(router.parseUrl(router.url).queryParams['returnTo']).toBe(path);
  });
  it('preserves a catalog query when entering from a direct link', async () => {
    const target = '/aves?q=colores&region=CL-RM&habitat=humedales&family=Tyrannidae';
    const harness = await RouterTestingHarness.create(target);
    const router = TestBed.inject(Router);
    harness
      .routeNativeElement!.querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(router.url).toBe(target));
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelectorAll('app-bird-card')).toHaveLength(1);
  });
  it('checks child navigation again after the demo ends', async () => {
    active.set(true);
    const harness = await RouterTestingHarness.create('/home');
    active.set(false);
    await harness.navigateByUrl('/aves');
    expect(TestBed.inject(Router).url.startsWith('/login?')).toBe(true);
  });
  it('accepts internal deep links and rejects unsupported or external destinations', () => {
    const router = TestBed.inject(Router);
    for (const url of [
      '/home',
      '/perfil',
      '/configuracion',
      '/aves/chucao?from=map',
      '/mi-birdex?collection=custom:one&status=pending',
      '/avistamientos/nuevo?species=chucao',
      '/mis-avistamientos/one/editar#photo',
    ])
      expect(demoReturnDestination(url, router)).toBe(url);
    for (const url of [
      'https://example.com',
      '//example.com',
      '/\\example.com',
      '/login',
      '/',
      '/missing',
      '/aves;other=1',
      '/aves/%2F%2Fevil',
      '/aves(aux:profile)',
      '/home\nother',
    ])
      expect(demoReturnDestination(url, router)).toBeUndefined();
    for (const code of [0, 10, 31])
      expect(
        demoReturnDestination('/aves?q=x' + String.fromCharCode(code) + 'y', router),
      ).toBeUndefined();
  });
});
