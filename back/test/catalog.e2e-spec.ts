import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { CatalogController, AdminCatalogController } from '../src/catalog/catalog.controller.js';
import { CatalogService } from '../src/catalog/catalog.service.js';
import { AuthGuard, AdministratorGuard } from '../src/auth/auth.guard.js';
import { JwtVerifier } from '../src/auth/jwt-verifier.js';
import { IdentityService } from '../src/auth/identity.service.js';
describe('Catalog HTTP surface and real editorial authorization', () => {
  let app: INestApplication;
  const catalog = {list:vi.fn(),options:vi.fn(),detail:vi.fn(),create:vi.fn(),edit:vi.fn(),status:vi.fn()};
  const verify = vi.fn(), me = vi.fn();
  beforeEach(async()=>{
    vi.resetAllMocks();
    catalog.list.mockResolvedValue({items:[],total:0,page:1,limit:24});catalog.options.mockResolvedValue({countries:[],regions:[],habitats:[],families:[],photos:[]});
    verify.mockResolvedValue({id:'11111111-1111-4111-8111-111111111111'});me.mockResolvedValue({role:'usuario'});
    const module = await Test.createTestingModule({controllers:[CatalogController,AdminCatalogController],providers:[AuthGuard,AdministratorGuard,{provide:CatalogService,useValue:catalog},{provide:JwtVerifier,useValue:{verify}},{provide:IdentityService,useValue:{me}}]}).compile();
    app=module.createNestApplication();app.setGlobalPrefix('api');await app.init();
  });
  afterEach(async()=>{await app.close();});
  it('serves authorized public editorial data without a user token',async()=>{
    await request(app.getHttpServer()).get('/api/catalog/species?q=ave&limit=1').expect(200).expect('Cache-Control','no-store');
    await request(app.getHttpServer()).get('/api/catalog/options').expect(200);
    expect(catalog.list).toHaveBeenCalledWith({q:'ave',limit:'1'});
    expect(verify).not.toHaveBeenCalled();
  });
  it.each([['get',''],['get','/chucao'],['post',''],['patch','/chucao'],['patch','/chucao/status']] as const)('rejects anonymous %s %s administrative access',async(method,path)=>{
    await request(app.getHttpServer())[method](`/api/admin/species${path}`).expect(401);
    expect(verify).not.toHaveBeenCalled();
  });
  it('rejects a demo bearer even if it claims administrator',async()=>{
    await request(app.getHttpServer()).post('/api/admin/species').set('Authorization','Bearer demo-admin').set('X-Role','administrador').send({role:'administrador'}).expect(401);
    expect(catalog.create).not.toHaveBeenCalled();
  });
  it('rejects a real ordinary account despite browser claims',async()=>{
    await request(app.getHttpServer()).patch('/api/admin/species/chucao/status').set('Authorization',`Bearer ${'a'.repeat(30)}`).send({status:'active',role:'administrador'}).expect(403);
    expect(catalog.status).not.toHaveBeenCalled();
  });
  it('requires backend administrator verification before forwarding an editorial write',async()=>{
    me.mockResolvedValue({role:'administrador'});catalog.status.mockResolvedValue({bird:{id:'chucao',status:'archived'}});
    await request(app.getHttpServer()).patch('/api/admin/species/chucao/status').set('Authorization',`Bearer ${'a'.repeat(30)}`).send({status:'archived'}).expect(200);
    expect(catalog.status).toHaveBeenCalledWith(expect.objectContaining({id:expect.any(String)}),'chucao',{status:'archived'});
  });
  it('does not provide a physical species deletion endpoint',async()=>{ await request(app.getHttpServer()).delete('/api/admin/species/chucao').expect(404); });
});
