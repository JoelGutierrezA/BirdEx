import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { routes } from '../../../../../app.routes';
import { APP_ENVIRONMENT } from '../../../../../shared/config/app-environment';
import {
  DemoSessionService,
  DEMO_SESSION_KEY,
} from '../../../../../shared/session/demo-session.service';
import { AuthService, SUPABASE_CLIENT } from '../../../../../shared/auth/auth.service';
import { AdminUsersService } from '../../services/admin-users.service';
import {
  DemoAdminUsersService,
  DEMO_ADMIN_USERS_KEY,
} from '../../services/demo-admin-users.service';

describe('Published demo users CRUD without real administrative authority', () => {
  let h: RouterTestingHarness;
  const sdk = { auth: { getSession: vi.fn(), signInWithPassword: vi.fn(), signUp: vi.fn() } };
  beforeEach(async () => {
    localStorage.removeItem(DEMO_ADMIN_USERS_KEY);
    sessionStorage.removeItem(DEMO_SESSION_KEY);
    vi.clearAllMocks();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Error('No remote API in demo')));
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
            adminDemoEnabled: false,
          },
        },
        { provide: SUPABASE_CLIENT, useValue: sdk },
        {
          provide: AdminUsersService,
          useFactory: () => {
            throw Error('Real user service must never initialize in demo');
          },
        },
      ],
    });
    TestBed.inject(DemoSessionService).start('admin');
    h = await RouterTestingHarness.create('/admin/usuarios');
    await settle();
  });
  afterEach(() => {
    localStorage.removeItem(DEMO_ADMIN_USERS_KEY);
    sessionStorage.removeItem(DEMO_SESSION_KEY);
    vi.unstubAllGlobals();
  });
  async function settle() {
    await h.fixture.whenStable();
    h.detectChanges();
  }
  const root = () => h.routeNativeElement!;
  function button(label: string, element: Element = root()) {
    return Array.from(element.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === label,
    )!;
  }
  async function click(label: string) {
    button(label).click();
    await settle();
  }
  async function field(name: string, value: string) {
    const input = root().querySelector<HTMLInputElement | HTMLSelectElement>(
      `[formControlName="${name}"]`,
    )!;
    input.value = value;
    input.dispatchEvent(
      new Event(input.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
    );
    await settle();
  }
  it('opens the complete local UI without minting an administrator or initializing real services', () => {
    expect(root().textContent).toContain('cambios simulados');
    expect(button('Nuevo usuario')).toBeTruthy();
    expect(root().querySelectorAll('tbody tr')).toHaveLength(3);
    expect(TestBed.inject(DemoSessionService).isAdmin()).toBe(true);
    expect(TestBed.inject(AuthService).identity()).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    expect(sdk.auth.getSession).not.toHaveBeenCalled();
  });
  it('creates from the accessible modal, shows a simulation result and restores focus', async () => {
    const opener = button('Nuevo usuario');
    opener.focus();
    await click('Nuevo usuario');
    const modal = root().querySelector('dialog')!;
    expect(modal.hasAttribute('open')).toBe(true);
    expect(document.activeElement).toBe(modal.querySelector('input'));
    await field('username', 'AveNueva');
    await field('publicName', 'Nueva Ave');
    await field('email', 'ave@example.test');
    await click('Guardar');
    expect(root().querySelector('app-admin-confirm dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
    expect(root().textContent).toContain('Usuario de prueba creado');
    expect(root().textContent).toContain('Nueva Ave');
    expect(fetch).not.toHaveBeenCalled();
    expect(sdk.auth.signUp).not.toHaveBeenCalled();
  });
  it('edits a user and role, and reports duplicate names inside the modal', async () => {
    await click('Editar');
    await field('publicName', 'Editado');
    await field('role', 'administrador');
    await click('Guardar');
    expect(root().textContent).toContain('Editado');
    await click('Nuevo usuario');
    await field('username', 'norte');
    await field('publicName', 'Duplicado');
    await field('email', 'ave@example.test');
    await click('Guardar');
    expect(root().querySelector('dialog [role="alert"]')?.textContent).toContain('ya está en uso');
    expect(root().querySelector('dialog')).not.toBeNull();
  });
  it('confirms state changes, filters inactive users and reactivates locally', async () => {
    const row = Array.from(root().querySelectorAll('tbody tr')).find((r) =>
      r.textContent?.includes('Observador Norte'),
    )!;
    button('Desactivar', row).click();
    await settle();
    expect((await TestBed.inject(DemoAdminUsersService).get('demo-norte')).status).toBe('active');
    await click('Desactivar cuenta');
    await field('status', 'suspended');
    await click('Buscar');
    expect(root().querySelectorAll('tbody tr')).toHaveLength(1);
    await click('Activar');
    await click('Activar cuenta');
    expect(root().textContent).toContain('No se encontraron usuarios');
  });
  it('requires delete confirmation and only removes a fictitious record', async () => {
    const row = Array.from(root().querySelectorAll('tbody tr')).find((r) =>
      r.textContent?.includes('Observador Norte'),
    )!;
    button('Eliminar usuario', row).click();
    await settle();
    expect(
      (await TestBed.inject(DemoAdminUsersService).list({ q: '', status: '', role: '', page: 1 }))
        .total,
    ).toBe(3);
    await click('Confirmar eliminación');
    expect(root().textContent).toContain('eliminado solo en este navegador');
    expect(root().querySelectorAll('tbody tr')).toHaveLength(2);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('opens detail with existing discoveries and protects its own account', async () => {
    await h.navigateByUrl('/admin/usuarios/demo-sur');
    await settle();
    expect(root().textContent).toContain('Observadora Sur');
    expect(root().textContent).toContain('Chucao');
    expect(root().textContent).toContain('No disponible');
    expect(button('Editar usuario')).toBeTruthy();
    await h.navigateByUrl('/admin/usuarios/demo-admin');
    await settle();
    expect(button('Desactivar cuenta').disabled).toBe(true);
    expect(button('Eliminar usuario').disabled).toBe(true);
  });
  it('traps keyboard focus, closes with Escape and restores the opener', async () => {
    const opener = button('Nuevo usuario');
    opener.focus();
    await click('Nuevo usuario');
    const dialog = root().querySelector('dialog')!,
      first = dialog.querySelector<HTMLInputElement>('input')!,
      last = button('Cancelar', dialog);
    last.focus();
    last.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }),
    );
    expect(document.activeElement).toBe(first);
    first.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }),
    );
    expect(document.activeElement).toBe(last);
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    await settle();
    expect(root().querySelector('app-admin-confirm dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });
  it('restores originals only after confirmation', async () => {
    await TestBed.inject(DemoAdminUsersService).create({
      username: 'AveNueva',
      publicName: 'Nueva',
      email: 'ave@example.test',
      role: 'usuario',
      status: 'active',
    });
    await click('Buscar');
    await click('Restablecer datos de prueba');
    await click('Restablecer');
    expect(root().querySelectorAll('tbody tr')).toHaveLength(3);
    expect(localStorage.getItem(DEMO_ADMIN_USERS_KEY)).toBeNull();
  });
  it('opens the local dashboard without granting actual administrative authority', async () => {
    await h.navigateByUrl('/admin/dashboard');
    await settle();
    expect(TestBed.inject(Router).url).toBe('/admin/dashboard');
    expect(TestBed.inject(AuthService).isAdmin()).toBe(false);
  });
  it('resumes the administrative deep link from its demo login option', async () => {
    TestBed.inject(DemoSessionService).end();
    await h.navigateByUrl('/');
    await h.navigateByUrl('/admin/usuarios');
    await settle();
    expect(TestBed.inject(Router).url).toContain('/login?');
    expect(root().querySelector('input[type="email"],input[type="password"]')).toBeNull();
    await click('Ver administración (demo)');
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/admin/usuarios'));
    await settle();
    expect(TestBed.inject(DemoSessionService).isAdmin()).toBe(true);
    expect(TestBed.inject(AuthService).identity()).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
  it('paginates the local dataset and combines search with role and state filters', async () => {
    const api = TestBed.inject(DemoAdminUsersService);
    for (let i = 0; i < 8; i++)
      await api.create({
        username: `Ave_${i}`,
        publicName: `Ave ${i}`,
        email: 'ave@example.test',
        role: 'usuario',
        status: 'active',
      });
    await click('Buscar');
    expect(root().querySelectorAll('tbody tr')).toHaveLength(10);
    await click('Siguiente');
    expect(root().querySelectorAll('tbody tr')).toHaveLength(1);
    await field('q', 'NORTE');
    await field('role', 'usuario');
    await field('status', 'active');
    await click('Buscar');
    expect(root().querySelectorAll('tbody tr')).toHaveLength(1);
    expect(root().textContent).toContain('Observador Norte');
  });
});
