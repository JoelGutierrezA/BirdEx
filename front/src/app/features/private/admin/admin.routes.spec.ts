import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../app.routes';
import { DemoSessionService } from '../../../shared/session/demo-session.service';
import { AdminDemoService } from './services/admin-demo.service';
describe('Administrative demonstration routing and layout separation', () => {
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
  it.each([
    '/admin',
    '/admin/dashboard',
    '/admin/aves',
    '/admin/aves/nueva',
    '/admin/aves/chucao',
    '/admin/aves/chucao/editar',
    '/admin/usuarios',
    '/admin/usuarios/demo-sur',
    '/admin/avistamientos',
    '/admin/ubicaciones',
  ])('redirects an inactive demo from %s to login with its internal destination', async (path) => {
    await RouterTestingHarness.create(path);
    const router = TestBed.inject(Router);
    expect(router.parseUrl(router.url).root.children['primary'].segments[0].path).toBe('login');
    expect(router.parseUrl(router.url).queryParams['returnTo']).toBe(
      path === '/admin' ? '/admin/dashboard' : path,
    );
  });
  it('enters admin from the secondary login option and resumes an administrative deep link', async () => {
    const harness = await RouterTestingHarness.create('/admin/aves/nueva');
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('.admin-entry')!.click();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/admin/aves/nueva'));
    await harness.fixture.whenStable();
    expect(admin()).toBe(true);
    expect(harness.routeNativeElement!.querySelector('app-admin-bird-form')).toBeTruthy();
    expect(harness.routeNativeElement!.querySelector('app-bottom-navigation')).toBeNull();
  });
  it('redirects root, login and observer routes according to admin mode', async () => {
    active.set(true);
    admin.set(true);
    const harness = await RouterTestingHarness.create('/');
    const router = TestBed.inject(Router);
    expect(router.url).toBe('/admin/dashboard');
    await harness.navigateByUrl('/login');
    expect(router.url).toBe('/admin/dashboard');
    await harness.navigateByUrl('/perfil');
    expect(router.url).toBe('/admin/dashboard');
    admin.set(false);
    await harness.navigateByUrl('/admin/usuarios');
    expect(router.url).toBe('/home');
  });
  it('shows service-backed dashboard totals and responds to mock review changes', async () => {
    active.set(true);
    admin.set(true);
    const harness = await RouterTestingHarness.create('/admin/dashboard');
    const read = (id: string) =>
      harness.routeNativeElement!.querySelector(`[data-testid=${id}]`)?.textContent?.trim();
    expect(read('admin-species-total')).toBe('12');
    expect(read('admin-users-total')).toBe('3');
    expect(read('admin-sightings-total')).toBe('4');
    expect(read('admin-locations-total')).toBe('29');
    expect(read('admin-pending-total')).toBe('2');
    TestBed.inject(AdminDemoService).review('demo-encuentro-1', 'approved');
    await harness.fixture.whenStable();
    expect(read('admin-pending-total')).toBe('1');
  });
  it('returns to the observer layout and can exit admin without clearing unrelated data', async () => {
    active.set(true);
    admin.set(true);
    const harness = await RouterTestingHarness.create('/admin/dashboard');
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>(
        'app-admin-navigation .other-actions button',
      )!
      .click();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/home'));
    await harness.fixture.whenStable();
    expect(admin()).toBe(false);
    expect(harness.routeNativeElement!.querySelector('app-bottom-navigation')).toBeTruthy();
    admin.set(true);
    await harness.navigateByUrl('/admin/dashboard');
    const buttons = harness.routeNativeElement!.querySelectorAll<HTMLButtonElement>(
      'app-admin-navigation .other-actions button',
    );
    buttons[1].click();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/login'));
    expect(active()).toBe(false);
    expect(admin()).toBe(false);
  });
});
