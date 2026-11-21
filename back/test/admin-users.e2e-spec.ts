import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AdminUsersController } from '../src/domain/admin-users.controller.js';
import { AdminUsersService } from '../src/domain/admin-users.service.js';
import { AuthGuard, AdministratorGuard } from '../src/auth/auth.guard.js';
import { JwtVerifier } from '../src/auth/jwt-verifier.js';
import { IdentityService } from '../src/auth/identity.service.js';

describe('Real authorization for all admin user routes', () => {
  let app: INestApplication;
  const users = {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    edit: vi.fn(),
    status: vi.fn(),
    remove: vi.fn(),
  };
  const me = vi.fn();
  const verify = vi.fn();
  beforeEach(async () => {
    vi.resetAllMocks();
    verify.mockResolvedValue({ id: '11111111-1111-4111-8111-111111111111' });
    me.mockResolvedValue({ role: 'usuario' });
    const module = await Test.createTestingModule({
      controllers: [AdminUsersController],
      providers: [
        AuthGuard,
        AdministratorGuard,
        { provide: AdminUsersService, useValue: users },
        { provide: JwtVerifier, useValue: { verify } },
        { provide: IdentityService, useValue: { me } },
      ],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });
  afterEach(async () => {
    await app.close();
  });
  it.each([
    ['get', ''],
    ['get', '/11111111-1111-4111-8111-111111111111'],
    ['post', ''],
    ['patch', '/11111111-1111-4111-8111-111111111111'],
    ['patch', '/11111111-1111-4111-8111-111111111111/status'],
    ['delete', '/11111111-1111-4111-8111-111111111111'],
  ] as const)('rejects missing credentials for %s %s', async (method, path) => {
    await request(app.getHttpServer())
      [method](`/api/admin/users${path}`)
      .expect(401);
    expect(verify).not.toHaveBeenCalled();
  });
  it('rejects a demo bearer and ignores roles in request headers', async () => {
    await request(app.getHttpServer())
      .get('/api/admin/users')
      .set('Authorization', 'Bearer demo-admin')
      .set('X-Role', 'administrador')
      .expect(401);
    expect(users.list).not.toHaveBeenCalled();
  });
  it('rejects a verified ordinary user despite claimed role', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${'a'.repeat(30)}`)
      .send({ role: 'administrador' })
      .expect(403);
    expect(users.create).not.toHaveBeenCalled();
  });
  it('permits a server-authorized administrator', async () => {
    me.mockResolvedValue({ role: 'administrador' });
    users.list.mockResolvedValue({ items: [], total: 0, page: 1, limit: 10 });
    await request(app.getHttpServer())
      .get('/api/admin/users?page=1')
      .set('Authorization', `Bearer ${'a'.repeat(30)}`)
      .expect(200)
      .expect('Cache-Control', 'no-store');
    expect(users.list).toHaveBeenCalledWith(
      expect.objectContaining({ id: expect.any(String) }),
      { page: '1' },
    );
  });
});
