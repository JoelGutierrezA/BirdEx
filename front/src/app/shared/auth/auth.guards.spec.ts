import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  provideRouter,
  Router,
  type ActivatedRouteSnapshot,
  type RouterStateSnapshot,
} from '@angular/router';
import { AuthService } from './auth.service';
import { APP_ENVIRONMENT } from '../config/app-environment';
import {
  requireDemoSession,
  requireAdminDemo,
  demoGuestOnly,
} from '../session/demo-session.guards';

describe('Real identity route gates', () => {
  let active: ReturnType<typeof signal<boolean>>;
  let admin: ReturnType<typeof signal<boolean>>;
  let ready: ReturnType<typeof vi.fn>;
  let api: ReturnType<typeof vi.fn>;
  const route = {} as ActivatedRouteSnapshot;
  beforeEach(() => {
    active = signal(false);
    admin = signal(false);
    ready = vi.fn().mockResolvedValue(undefined);
    api = vi.fn().mockResolvedValue({ authorized: true });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: APP_ENVIRONMENT,
          useValue: { production: true, mode: 'real', adminDemoEnabled: true },
        },
        {
          provide: AuthService,
          useValue: { isActive: active, isAdmin: admin, ensureReady: ready, api },
        },
      ],
    });
  });
  const state = (url: string) => ({ url }) as RouterStateSnapshot;
  it('waits for initialization before making a private navigation decision', async () => {
    let finish: () => void = () => {};
    ready.mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)));
    const pending = TestBed.runInInjectionContext(() => requireDemoSession(route, state('/home')));
    active.set(true);
    finish();
    expect(await pending).toBe(true);
  });
  it('redirects an unauthenticated or expired session to login', async () => {
    const result = await TestBed.runInInjectionContext(() =>
      requireDemoSession(route, state('/perfil')),
    );
    expect(String(result)).toContain('/login');
  });
  it('allows a verified owner to reach their profile', async () => {
    active.set(true);
    expect(
      await TestBed.runInInjectionContext(() => requireDemoSession(route, state('/perfil'))),
    ).toBe(true);
  });
  it('keeps personal legacy local records outside real account routes', async () => {
    active.set(true);
    const result = await TestBed.runInInjectionContext(() =>
      requireDemoSession(route, state('/mis-avistamientos')),
    );
    expect(String(result)).toContain('/home?feature=pending');
  });
  it('does not grant administrator access from an active user session', async () => {
    active.set(true);
    const result = await TestBed.runInInjectionContext(() =>
      requireAdminDemo(route, state('/admin/dashboard')),
    );
    expect(String(result)).toBe('/home');
    expect(api).not.toHaveBeenCalled();
  });
  it('checks the backend even when a browser flag claims administrator', async () => {
    active.set(true);
    admin.set(true);
    api.mockRejectedValue(new Error('forbidden'));
    const result = await TestBed.runInInjectionContext(() =>
      requireAdminDemo(route, state('/admin/dashboard')),
    );
    expect(String(result)).toBe('/home');
    expect(api).toHaveBeenCalledWith('admin-access');
  });
  it('admits administrators only after the backend authorizes access', async () => {
    active.set(true);
    admin.set(true);
    expect(
      await TestBed.runInInjectionContext(() => requireAdminDemo(route, state('/admin/dashboard'))),
    ).toBe(true);
    expect(api).toHaveBeenCalledWith('admin-access');
  });
  it('keeps public login available to guests and redirects authenticated identities', async () => {
    expect(await TestBed.runInInjectionContext(() => demoGuestOnly(route, state('/login')))).toBe(
      true,
    );
    active.set(true);
    const result = await TestBed.runInInjectionContext(() => demoGuestOnly(route, state('/login')));
    expect(TestBed.inject(Router).serializeUrl(result as ReturnType<Router['parseUrl']>)).toBe(
      '/home',
    );
  });
});
