import { TestBed } from '@angular/core/testing';
import { APP_ENVIRONMENT } from '../../../../shared/config/app-environment';
import { DEMO_USERS } from '../data/admin-demo.mock';
import {
  DemoAdminUsersService,
  DEMO_ADMIN_ACTOR,
  DEMO_ADMIN_USERS_KEY,
} from './demo-admin-users.service';
import { AdminDemoService } from './admin-demo.service';
const input = {
  username: 'AveNueva',
  publicName: 'Nueva Ave',
  email: 'ave@example.test',
  role: 'usuario' as const,
  status: 'active' as const,
};
const filters = { q: '', role: '', status: '', page: 1 };
describe('Persistent local-only administrative users', () => {
  beforeEach(() => {
    localStorage.removeItem(DEMO_ADMIN_USERS_KEY);
    TestBed.configureTestingModule({
      providers: [
        {
          provide: APP_ENVIRONMENT,
          useValue: {
            production: true,
            mode: 'demo',
            demoAccessEnabled: true,
            adminDemoEnabled: false,
          },
        },
      ],
    });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Error('No remote access')));
  });
  afterEach(() => {
    localStorage.removeItem(DEMO_ADMIN_USERS_KEY);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  it('reuses original records and derives counters rather than inventing history', async () => {
    const api = TestBed.inject(DemoAdminUsersService),
      list = await api.list(filters);
    expect(list.total).toBe(3);
    expect(list.items.find((u) => u.id === 'demo-sur')).toMatchObject({
      publicName: 'Observadora Sur',
      discoveredCount: 3,
      sightingCount: 2,
      createdAt: null,
    });
    expect(api.discoveredNames('demo-sur')).toContain('Chucao');
    expect(fetch).not.toHaveBeenCalled();
  });
  it('creates, edits and deletes locally without changing source mocks or sending mail', async () => {
    const original = JSON.stringify(DEMO_USERS),
      api = TestBed.inject(DemoAdminUsersService);
    const user = await api.create(input);
    expect(user.id).toMatch(/^demo-/);
    expect(user.createdAt).toBeTruthy();
    await api.edit(user.id, {
      username: 'AveEditada',
      publicName: 'Nombre editado',
      role: 'administrador',
    });
    expect(await api.get(user.id)).toMatchObject({ username: 'AveEditada', role: 'administrador' });
    expect((await api.remove(user.id)).deletion).toBe('simulated');
    await expect(api.get(user.id)).rejects.toThrow('no encontrado');
    expect(JSON.stringify(DEMO_USERS)).toBe(original);
    expect(fetch).not.toHaveBeenCalled();
    expect(localStorage.getItem(DEMO_ADMIN_USERS_KEY)).not.toContain(input.email);
  });
  it('validates uniqueness, lengths, roles and email', async () => {
    const api = TestBed.inject(DemoAdminUsersService);
    await api.create(input);
    await expect(api.create({ ...input, username: 'avenueva' })).rejects.toThrow('ya está en uso');
    await expect(api.create({ ...input, username: 'x' })).rejects.toThrow();
    await expect(api.create({ ...input, publicName: ' ' })).rejects.toThrow();
    await expect(api.create({ ...input, email: 'invalid' })).rejects.toThrow();
    await expect(api.create({ ...input, role: 'superuser' as never })).rejects.toThrow();
  });
  it('activates and deactivates users and applies combined filters', async () => {
    const api = TestBed.inject(DemoAdminUsersService);
    await api.status('demo-sur', 'suspended');
    expect(
      (await api.list({ ...filters, status: 'suspended', role: 'usuario', q: 'SUR' })).items.map(
        (u) => u.id,
      ),
    ).toEqual(['demo-sur']);
    await api.status('demo-sur', 'active');
    expect((await api.list({ ...filters, status: 'suspended' })).total).toBe(0);
  });
  it('protects the current account and the last active administrator', async () => {
    const api = TestBed.inject(DemoAdminUsersService);
    await expect(api.status(DEMO_ADMIN_ACTOR, 'suspended')).rejects.toThrow('administrador activo');
    await expect(
      api.edit(DEMO_ADMIN_ACTOR, { username: 'admin', publicName: 'Admin', role: 'usuario' }),
    ).rejects.toThrow('administrador activo');
    await api.create({ ...input, role: 'administrador' });
    await expect(api.remove(DEMO_ADMIN_ACTOR)).rejects.toThrow('propia cuenta');
  });
  it('paginates ten records and clamps the page after removal', async () => {
    const api = TestBed.inject(DemoAdminUsersService);
    for (let i = 0; i < 8; i++) await api.create({ ...input, username: `Ave_${i}` });
    expect((await api.list(filters)).items).toHaveLength(10);
    const page = await api.list({ ...filters, page: 2 });
    expect(page.items).toHaveLength(1);
    await api.remove('demo-norte');
    expect((await api.list({ ...filters, page: 2 })).page).toBe(1);
  });
  it('restores a fresh service from its isolated local namespace', async () => {
    const api = TestBed.inject(DemoAdminUsersService);
    const created = await api.create(input);
    const restored = TestBed.runInInjectionContext(() => new DemoAdminUsersService());
    expect((await restored.get(created.id)).username).toBe(input.username);
    localStorage.setItem('birdex.unrelated.test', 'preserve');
    await restored.reset();
    expect((await restored.list(filters)).total).toBe(3);
    expect(localStorage.getItem('birdex.unrelated.test')).toBe('preserve');
    localStorage.removeItem('birdex.unrelated.test');
    expect(localStorage.getItem(DEMO_ADMIN_USERS_KEY)).toBeNull();
  });
  it('keeps mock observers and dashboard totals in sync with local edits', async () => {
    const api = TestBed.inject(DemoAdminUsersService),
      demo = TestBed.inject(AdminDemoService);
    await api.edit('demo-sur', {
      username: 'SurEditada',
      publicName: 'Nuevo nombre',
      role: 'usuario',
    });
    expect(demo.observerName('demo-sur')).toBe('Nuevo nombre');
    await api.create(input);
    expect(demo.users).toHaveLength(4);
  });
  it('discards expired or tampered snapshots and cannot import a real user', async () => {
    localStorage.setItem(
      DEMO_ADMIN_USERS_KEY,
      JSON.stringify({ version: 1, expiresAt: Date.now() - 1, records: [] }),
    );
    const api = TestBed.inject(DemoAdminUsersService);
    expect((await api.list(filters)).total).toBe(3);
    expect(api.storageIssue()).toContain('venció');
    localStorage.setItem(
      DEMO_ADMIN_USERS_KEY,
      JSON.stringify({
        version: 1,
        expiresAt: Date.now() + 10000,
        records: [{ user: { ...input, id: 'real-user' } }],
      }),
    );
    const restored = TestBed.runInInjectionContext(() => new DemoAdminUsersService());
    expect((await restored.list(filters)).total).toBe(3);
  });
  it('reports unavailable storage without claiming persistence', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw Error('Quota');
    });
    const api = TestBed.inject(DemoAdminUsersService);
    const user = await api.create(input);
    expect((await api.get(user.id)).username).toBe(input.username);
    expect(api.storageIssue()).toContain('memoria');
  });
  it('rejects local operations in real mode', async () => {
    TestBed.overrideProvider(APP_ENVIRONMENT, {
      useValue: { production: true, mode: 'real', adminDemoEnabled: false },
    });
    await expect(TestBed.inject(DemoAdminUsersService).create(input)).rejects.toThrow(
      'no están disponibles',
    );
    expect(fetch).not.toHaveBeenCalled();
  });
});
