import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { AdminRealUsers } from './admin-real-users';
import { AdminUsersService, type AdminUser } from '../../services/admin-users.service';
import { AuthService } from '../../../../../shared/auth/auth.service';
import { DemoAdminUsersService } from '../../services/demo-admin-users.service';

const user: AdminUser = {
  id: '33333333-3333-4333-8333-333333333333',
  username: 'Ave',
  publicName: 'Observador',
  role: 'usuario',
  status: 'active',
  createdAt: '2026-11-20T12:00:00Z',
  discoveredCount: null,
  sightingCount: null,
};
describe('Real administrative users interface', () => {
  let fixture: ComponentFixture<AdminRealUsers>;
  const params = new BehaviorSubject(convertToParamMap({}));
  const api = {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    edit: vi.fn(),
    status: vi.fn(),
    remove: vi.fn(),
  };
  beforeEach(async () => {
    vi.resetAllMocks();
    params.next(convertToParamMap({}));
    api.list.mockResolvedValue({ items: [user], page: 1, limit: 10, total: 12 });
    api.get.mockResolvedValue(user);
    api.create.mockResolvedValue({ ...user, status: 'pending_legal' });
    api.edit.mockResolvedValue(user);
    api.status.mockResolvedValue(user);
    api.remove.mockResolvedValue({
      user: { ...user, status: 'deleting' },
      deletion: 'pending',
      message: 'Eliminación pendiente.',
    });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: params, snapshot: { paramMap: params.value } },
        },
        { provide: AdminUsersService, useValue: api },
        {
          provide: DemoAdminUsersService,
          useFactory: () => {
            throw Error('No demo fallback in real mode');
          },
        },
        {
          provide: AuthService,
          useValue: {
            real: true,
            usingRealSession: signal(true),
            identity: signal({ id: '11111111-1111-4111-8111-111111111111' }),
          },
        },
      ],
    });
    fixture = TestBed.createComponent(AdminRealUsers);
    await settle();
  });
  async function settle() {
    await fixture.whenStable();
    fixture.detectChanges();
  }
  const element = () => fixture.nativeElement as HTMLElement;
  function button(label: string, root: HTMLElement = element()) {
    return Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === label,
    )!;
  }
  async function click(label: string) {
    button(label).click();
    await settle();
  }
  async function fill(name: string, value: string) {
    const input = element().querySelector<HTMLInputElement | HTMLSelectElement>(
      `[formControlName="${name}"]`,
    )!;
    input.value = value;
    input.dispatchEvent(
      new Event(input.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
    );
    await settle();
  }
  it('shows real data and requests filters with ten-item pagination', async () => {
    expect(element().textContent).toContain('Observador');
    expect(element().textContent).toContain('No disponible');
    await fill('q', 'Ave');
    await fill('role', 'usuario');
    element()
      .querySelector('form.filters')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle();
    expect(api.list).toHaveBeenLastCalledWith({ q: 'Ave', role: 'usuario', status: '', page: 1 });
    await click('Siguiente');
    expect(api.list).toHaveBeenLastCalledWith({ q: 'Ave', role: 'usuario', status: '', page: 2 });
  });
  it('validates and sends an invitation without password controls', async () => {
    await click('Nuevo usuario');
    expect(button('Guardar').disabled).toBe(true);
    await fill('username', 'AveNueva');
    await fill('publicName', 'Nueva ave');
    await fill('email', 'ave@example.test');
    expect(element().querySelector('input[type="password"]')).toBeNull();
    await click('Guardar');
    expect(api.create).toHaveBeenCalledWith({
      username: 'AveNueva',
      publicName: 'Nueva ave',
      email: 'ave@example.test',
      role: 'usuario',
      status: 'active',
    });
    expect(element().textContent).toContain('Invitación enviada');
  });
  it('edits role and names without changing email or password', async () => {
    await click('Editar');
    await fill('role', 'administrador');
    await fill('publicName', 'Nombre editado');
    await click('Guardar');
    expect(api.edit).toHaveBeenCalledWith(user.id, {
      username: 'Ave',
      publicName: 'Nombre editado',
      role: 'administrador',
    });
  });
  it('requires confirmation and displays pending deletion truthfully', async () => {
    await click('Eliminar usuario');
    expect(api.remove).not.toHaveBeenCalled();
    await click('Confirmar eliminación');
    expect(api.remove).toHaveBeenCalledWith(user.id);
    expect(element().textContent).toContain('Eliminación pendiente.');
  });
  it('confirms deactivation and preserves a provider error instead of success', async () => {
    api.status.mockRejectedValue(new Error('No se confirmó Supabase Auth'));
    await click('Desactivar');
    const dialog = element().querySelector<HTMLElement>('dialog')!;
    button('Desactivar cuenta', dialog).click();
    await settle();
    expect(api.status).toHaveBeenCalledWith(user.id, 'suspended');
    expect(dialog.textContent).toContain('No se confirmó Supabase Auth');
    expect(element().textContent).not.toContain('Estado actualizado.');
  });
  it('shows empty, loading and recoverable error states', async () => {
    api.list.mockResolvedValue({ items: [], page: 1, limit: 10, total: 0 });
    await click('Buscar');
    expect(element().textContent).toContain('No se encontraron usuarios');
    api.list.mockRejectedValue(new Error('Sin conexión'));
    await click('Buscar');
    expect(element().querySelector('[role="alert"]')?.textContent).toContain('Sin conexión');
    api.list.mockResolvedValue({ items: [user], page: 1, limit: 10, total: 1 });
    await click('Reintentar');
    expect(element().textContent).toContain('Observador');
  });
  it('loads real detail when the route identifier changes', async () => {
    params.next(convertToParamMap({ id: user.id }));
    await settle();
    expect(api.get).toHaveBeenCalledWith(user.id);
    expect(element().textContent).toContain('20/11/2026');
    expect(element().textContent).toContain('Editar usuario');
  });
  it('confirms account activation', async () => {
    api.list.mockResolvedValue({
      items: [{ ...user, status: 'suspended' }],
      page: 1,
      limit: 10,
      total: 1,
    });
    await click('Buscar');
    await click('Activar');
    button('Activar cuenta', element().querySelector<HTMLElement>('dialog')!).click();
    await settle();
    expect(api.status).toHaveBeenCalledWith(user.id, 'active');
    expect(element().textContent).toContain('Estado actualizado.');
  });
  it('keeps the create form and displays an invitation error without a success notice', async () => {
    api.create.mockRejectedValue(new Error('SMTP no disponible'));
    await click('Nuevo usuario');
    await fill('username', 'NuevaAve');
    await fill('publicName', 'Ave');
    await fill('email', 'ave@example.test');
    await click('Guardar');
    expect(element().querySelector('[role="alert"]')?.textContent).toContain('SMTP no disponible');
    expect(element().querySelector('.user-form')).not.toBeNull();
    expect(element().textContent).not.toContain('Invitación enviada.');
  });
});
