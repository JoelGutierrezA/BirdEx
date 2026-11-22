import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { APP_ENVIRONMENT } from './app-environment';
import { DemoSessionService } from '../session/demo-session.service';

describe('Production deployment navigation', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        {
          provide: APP_ENVIRONMENT,
          useValue: {
            production: true,
            mode: 'demo',
            apiBaseUrl: '',
            supabaseUrl: '',
            supabasePublishableKey: '',
            adminDemoEnabled: true,
          },
        },
      ],
    });
  });

  it.each([
    '/',
    '/login',
    '/registro',
    '/recuperar-contrasena',
    '/terminos-y-condiciones',
    '/politica-de-privacidad',
  ])('resolves direct public route %s', async (path) => {
    await RouterTestingHarness.create(path);
    expect(TestBed.inject(Router).url).toBe(path);
  });

  it.each(['/home', '/aves', '/mapa', '/mi-birdex'])(
    'preserves the guest redirect for direct internal route %s',
    async (path) => {
      await RouterTestingHarness.create(path);
      const url = TestBed.inject(Router).parseUrl(TestBed.inject(Router).url);
      expect(url.queryParams['returnTo']).toBe(path);
      expect(url.root.children['primary'].segments[0].path).toBe('login');
    },
  );

  it('hides admin login and blocks administrative deep links in production', async () => {
    const harness = await RouterTestingHarness.create('/admin/aves');
    expect(TestBed.inject(Router).url).toContain('/login');
    expect(harness.routeNativeElement!.querySelector('.admin-entry')).toBeNull();
    expect(TestBed.inject(DemoSessionService).adminDemoEnabled).toBe(false);
  });
});
