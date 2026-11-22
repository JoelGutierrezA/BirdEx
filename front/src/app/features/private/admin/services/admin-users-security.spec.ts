import { TestBed } from '@angular/core/testing';
import {
  provideRouter,
  Router,
  type ActivatedRouteSnapshot,
  type RouterStateSnapshot,
} from '@angular/router';
import { APP_ENVIRONMENT } from '../../../../shared/config/app-environment';
import { AuthService } from '../../../../shared/auth/auth.service';
import { requireAdminDemo } from '../../../../shared/session/demo-session.guards';
import { SESSION_ACCESS } from '../../../../shared/session/demo-session.service';
import { signal } from '@angular/core';

describe('Users preview never grants real administrative access', () => {
  it.each([false, true])(
    'rejects a real account when authorization fails (claimed admin: %s)',
    async (admin) => {
      const api = vi.fn().mockRejectedValue(Error('Forbidden'));
      TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          {
            provide: APP_ENVIRONMENT,
            useValue: { production: true, mode: 'real', demoAccessEnabled: true },
          },
          {
            provide: AuthService,
            useValue: {
              ensureReady: async () => {},
              isActive: () => true,
              isAdmin: () => admin,
              api,
            },
          },
        ],
      });
      const result = await TestBed.runInInjectionContext(() =>
        requireAdminDemo(
          {} as ActivatedRouteSnapshot,
          { url: '/admin/usuarios' } as RouterStateSnapshot,
        ),
      );
      expect(TestBed.inject(Router).serializeUrl(result as ReturnType<Router['parseUrl']>)).toBe(
        '/home',
      );
      if (admin) expect(api).toHaveBeenCalledWith('admin-access');
      else expect(api).not.toHaveBeenCalled();
    },
  );
  it('does not open a production preview when demo access was not explicitly enabled', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: APP_ENVIRONMENT,
          useValue: { production: true, mode: 'demo', demoAccessEnabled: false },
        },
        { provide: SESSION_ACCESS, useValue: { isActive: signal(true), isAdmin: signal(true) } },
      ],
    });
    const result = await TestBed.runInInjectionContext(() =>
      requireAdminDemo(
        {} as ActivatedRouteSnapshot,
        { url: '/admin/usuarios' } as RouterStateSnapshot,
      ),
    );
    expect(TestBed.inject(Router).serializeUrl(result as ReturnType<Router['parseUrl']>)).toBe(
      '/login?returnTo=%2Fadmin%2Fusuarios',
    );
  });
});
