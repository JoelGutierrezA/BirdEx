import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.config.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    // Las pruebas HTTP no deben utilizar credenciales ni abrir una base real.
    vi.stubEnv('DATABASE_URL', '');
    vi.stubEnv('DB_REQUIRED', 'false');
    vi.stubEnv('DB_SSL', 'true');
    vi.stubEnv('DB_POOL_MAX', '3');
    vi.stubEnv('NODE_TLS_REJECT_UNAUTHORIZED', '');
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  it('/api/health (GET)', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect('Content-Type', /json/)
      .expect({ status: 'ok' });
  });

  it.each(['http://localhost:4200', 'http://127.0.0.1:4200'])(
    'allows the local frontend origin %s',
    (origin) =>
      request(app.getHttpServer())
        .get('/api/health')
        .set('Origin', origin)
        .expect(200)
        .expect('Access-Control-Allow-Origin', origin),
  );

  it('does not allow an unrelated origin through CORS', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/health')
      .set('Origin', 'https://example.com')
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it('handles local preflight', () =>
    request(app.getHttpServer())
      .options('/api/health')
      .set('Origin', 'http://localhost:4200')
      .set('Access-Control-Request-Method', 'GET')
      .expect(204)
      .expect('Access-Control-Allow-Origin', 'http://localhost:4200'));

  it('uses configured production origins and rejects lookalikes', async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const productionApp = moduleFixture.createNestApplication();
    configureApp(productionApp, {
      port: 10000,
      corsOrigins: ['https://pages.example.test'],
    });
    await productionApp.init();
    try {
      await request(productionApp.getHttpServer())
        .get('/api/health')
        .set('Origin', 'https://pages.example.test')
        .expect(200)
        .expect('Access-Control-Allow-Origin', 'https://pages.example.test');
      const response = await request(productionApp.getHttpServer())
        .get('/api/health')
        .set('Origin', 'https://pages.example.test.attacker.test')
        .expect(200);
      expect(response.headers['access-control-allow-origin']).toBeUndefined();
    } finally {
      await productionApp.close();
    }
  });
  it('keeps health reachable while explicit none denies browser CORS', async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const closedApp = moduleFixture.createNestApplication();
    configureApp(closedApp, { port: 10000, corsOrigins: [] });
    await closedApp.init();
    try {
      const response = await request(closedApp.getHttpServer())
        .get('/api/health')
        .set('Origin', 'https://any.example.test')
        .expect(200);
      expect(response.headers['access-control-allow-origin']).toBeUndefined();
    } finally {
      await closedApp.close();
    }
  });
});
