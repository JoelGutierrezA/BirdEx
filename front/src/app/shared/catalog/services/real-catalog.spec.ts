import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { routes } from '../../../app.routes';
import { firstValueFrom } from 'rxjs';
import { APP_ENVIRONMENT } from '../../config/app-environment';
import { AuthService } from '../../auth/auth.service';
import { DemoSessionService, DEMO_SESSION_KEY } from '../../session/demo-session.service';
import { CatalogService } from './catalog.service';
import { CatalogApiService } from './catalog-api.service';
import { CATALOG_STORAGE_KEY } from '../storage/local-catalog-storage';
import { BIRDS } from '../data/birds.mock';
import { Bird } from '../models/bird';
import { draftFromBird } from '../models/catalog-overlay';
import { AdminCatalogService } from '../../../features/private/admin/services/admin-catalog.service';

const bird: Bird = {
  ...BIRDS.find((b) => b.id === 'chucao')!,
  commonName: 'Ficha del API de prueba',
  databaseId: '44444444-4444-4444-8444-444444444444',
  status: 'active',
  updatedAt: '2026-11-22T00:00:00.123456Z',
  photoReferenceId: 'chucao',
  distributionSource: 'Fixture local revisada',
  distributionApproved: true,
};
const entry = { bird, visible: true, deleted: false, original: true };
const options = {
  countries: [{ id: 'CL', name: 'Chile' }],
  regions: [{ id: 'CL-RM', countryId: 'CL', name: 'Metropolitana', shortName: 'Metropolitana' }],
  habitats: [{ id: 'bosque-nativo', name: 'Bosque nativo' }],
  families: ['Rhinocryptidae'],
  photos: [{ id: 'chucao', commonName: 'Chucao', photo: bird.photo }],
};
describe('Real catalog selection and local demo isolation', () => {
  let request: ReturnType<typeof vi.fn>, administrative: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    sessionStorage.removeItem(DEMO_SESSION_KEY);
    localStorage.removeItem(CATALOG_STORAGE_KEY);
    localStorage.setItem(
      'stage11-personal-history',
      JSON.stringify({ birdIds: ['chucao', 'legacy-hidden'] }),
    );
    request = vi.fn(
      async (url: string) =>
        new Response(
          JSON.stringify(
            url.includes('/options')
              ? options
              : /\/species\/chucao$/.test(url)
                ? bird
                : { items: [bird], total: 1, page: 1, limit: 100 },
          ),
        ),
    );
    administrative = vi.fn(async (path: string, method = 'GET') =>
      method === 'GET' && path.startsWith('?')
        ? { items: [entry], total: 1, page: 1, limit: 100 }
        : entry,
    );
    vi.stubGlobal('fetch', request);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: APP_ENVIRONMENT,
          useValue: {
            production: true,
            mode: 'real',
            demoAccessEnabled: true,
            adminDemoEnabled: true,
            apiBaseUrl: 'https://api.test/api',
            supabaseUrl: '',
            supabasePublishableKey: '',
          },
        },
        {
          provide: AuthService,
          useFactory: () => {
            const demo = TestBed.inject(DemoSessionService);
            return {
              real: true,
              usingRealSession: computed(() => !demo.isActive()),
              isActive: computed(() => !demo.isActive()),
              isAdmin: computed(() => !demo.isActive()),
              identity: signal({ id: '11111111-1111-4111-8111-111111111111' }),
              adminCatalogApi: administrative,
              ensureReady: async () => {},
              api: async () => ({ authorized: true }),
            };
          },
        },
      ],
    });
  });
  afterEach(() => {
    sessionStorage.removeItem(DEMO_SESSION_KEY);
    localStorage.removeItem(CATALOG_STORAGE_KEY);
    localStorage.removeItem('stage11-personal-history');
    vi.unstubAllGlobals();
  });
  async function first<T>(source: import('rxjs').Observable<T>) {
    const result = firstValueFrom(source);
    TestBed.tick();
    return result;
  }
  it('uses the API for real searches, preserves slug routes and does not import local overlays', async () => {
    const catalog = TestBed.inject(CatalogService);
    const result = await first(
      catalog.search({
        q: 'chucao',
        family: 'Rhinocryptidae',
        region: 'CL-RM',
        habitat: 'bosque-nativo',
      }),
    );
    expect(result).toEqual([bird]);
    expect(result[0].id).toBe('chucao');
    expect(result[0].databaseId).toBe(bird.databaseId);
    expect(String(request.mock.calls[0][0])).toContain('region=CL-RM');
    expect(localStorage.getItem(CATALOG_STORAGE_KEY)).toBeNull();
    expect(JSON.parse(localStorage.getItem('stage11-personal-history')!).birdIds).toEqual([
      'chucao',
      'legacy-hidden',
    ]);
    expect(catalog.isVisible('chucao')).toBe(true);
  });
  it('shows an empty real catalog instead of the 12 mock species', async () => {
    request.mockImplementation(async () => new Response(JSON.stringify({ items: [], total: 0 })));
    expect(await first(TestBed.inject(CatalogService).search())).toEqual([]);
  });
  it('propagates API failures and never substitutes mock species', async () => {
    request.mockRejectedValue(Error('API unavailable'));
    const catalog = TestBed.inject(CatalogService);
    await expect(first(catalog.search())).rejects.toThrow('API unavailable');
    expect(catalog.storageNotice()).toContain('API unavailable');
    expect(await first(catalog.allBirds())).toEqual([]);
  });
  it('resolves historical slugs without revealing the hidden editorial record', async () => {
    request.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            ...bird,
            status: 'archived',
            historical: true,
            description: '',
            photo: null,
            locations: [],
            habitatIds: [],
          }),
        ),
    );
    const catalog = TestBed.inject(CatalogService),
      result = await first(catalog.findById('chucao'));
    expect(result).toMatchObject({
      id: 'chucao',
      databaseId: bird.databaseId,
      historical: true,
      photo: null,
    });
    expect(catalog.isVisible('chucao')).toBe(false);
  });
  it('loads filter options and photo references from NestJS', async () => {
    expect(await first(TestBed.inject(CatalogService).getOptions())).toEqual(options);
  });
  it('reads all bounded pages without silently dropping matches', async () => {
    request.mockImplementation(async (url: string) => {
      const page = Number(new URL(url).searchParams.get('page'));
      return new Response(
        JSON.stringify({
          items:
            page === 1
              ? Array.from({ length: 100 }, (_, i) => ({ ...bird, id: `fixture-${i}` }))
              : [{ ...bird, id: 'fixture-last' }],
          total: 101,
        }),
      );
    });
    const result = await TestBed.inject(CatalogApiService).listAll<Bird>(false);
    expect(result).toHaveLength(101);
    expect(request).toHaveBeenCalledTimes(2);
  });
  it('keeps real administrative writes out of local storage and includes the edit revision', async () => {
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const admin = TestBed.inject(AdminCatalogService);
    TestBed.tick();
    await vi.waitFor(() => expect(admin.entries()).toHaveLength(1));
    const id = await admin.save(draftFromBird(bird), 'chucao', bird);
    expect(id).toBe('chucao');
    expect(administrative).toHaveBeenCalledWith(
      '/chucao',
      'PATCH',
      expect.objectContaining({
        expectedUpdatedAt: bird.updatedAt,
        distributionSource: bird.distributionSource,
      }),
    );
    await admin.setStatus('chucao', 'archived');
    expect(administrative).toHaveBeenCalledWith('/chucao/status', 'PATCH', { status: 'archived' });
    expect(write).not.toHaveBeenCalled();
    write.mockRestore();
  });
  it('switches to the independent mock catalog and simulates CRUD without a remote request', async () => {
    const catalog = TestBed.inject(CatalogService),
      admin = TestBed.inject(AdminCatalogService);
    const seen: (readonly Bird[])[] = [];
    const subscription = catalog.search().subscribe((birds) => seen.push(birds));
    TestBed.tick();
    await vi.waitFor(() => expect(seen.at(-1)).toEqual([bird]));
    TestBed.inject(DemoSessionService).start('admin');
    TestBed.tick();
    await vi.waitFor(() => expect(seen.at(-1)).toHaveLength(12));
    request.mockClear();
    administrative.mockClear();
    const draft = { ...draftFromBird(BIRDS[0]), id: 'stage11-local-only' };
    await admin.save(draft);
    await admin.setVisibility(draft.id, false);
    await admin.remove(draft.id);
    await expect(TestBed.inject(CatalogApiService).admin('', 'POST', draft)).rejects.toThrow(
      'demostración',
    );
    expect(request).not.toHaveBeenCalled();
    expect(administrative).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem('stage11-personal-history')!).birdIds).toEqual([
      'chucao',
      'legacy-hidden',
    ]);
    subscription.unsubscribe();
  });
  it('renders the existing catalog and species route with API data and without demo personal widgets', async () => {
    const h = await RouterTestingHarness.create('/aves?q=chucao');
    await h.fixture.whenStable();
    h.detectChanges();
    expect(h.routeNativeElement!.querySelectorAll('app-bird-card')).toHaveLength(1);
    expect(h.routeNativeElement!.textContent).toContain(bird.commonName);
    expect(h.routeNativeElement!.querySelector('app-discovery-status')).toBeNull();
    await h.navigateByUrl('/aves/chucao');
    await h.fixture.whenStable();
    h.detectChanges();
    await vi.waitFor(() => {
      h.detectChanges();
      expect(h.routeNativeElement!.querySelector('#species-title')?.textContent).toBe(
        bird.commonName,
      );
    });
    expect(
      h.routeNativeElement!.querySelector(
        'app-discovery-toggle,app-species-sightings,app-sighting-summary',
      ),
    ).toBeNull();
  });
  it('renders an empty real catalog with an appropriate message', async () => {
    request.mockImplementation(
      async (url: string) =>
        new Response(JSON.stringify(url.includes('/options') ? options : { items: [], total: 0 })),
    );
    const h = await RouterTestingHarness.create('/aves');
    await h.fixture.whenStable();
    h.detectChanges();
    expect(h.routeNativeElement!.textContent).toContain('Todavía no hay especies activas');
    expect(h.routeNativeElement!.querySelectorAll('app-bird-card')).toHaveLength(0);
  });
  it('opens the existing real admin list and edit form with three lifecycle states and revision metadata', async () => {
    const h = await RouterTestingHarness.create('/admin/aves');
    await h.fixture.whenStable();
    h.detectChanges();
    expect(h.routeNativeElement!.textContent).toContain(bird.commonName);
    expect(
      h.routeNativeElement!.querySelectorAll('select[aria-label^="Estado de"] option'),
    ).toHaveLength(3);
    await h.navigateByUrl('/admin/aves/chucao/editar');
    await h.fixture.whenStable();
    h.detectChanges();
    expect(
      h.routeNativeElement!.querySelector<HTMLInputElement>('#bird-identifier')?.readOnly,
    ).toBe(true);
    expect(
      h.routeNativeElement!.querySelector<HTMLInputElement>('#bird-distribution-source')?.value,
    ).toBe(bird.distributionSource);
    expect(h.routeNativeElement!.querySelector('app-admin-bird-form')).not.toBeNull();
    expect(administrative).toHaveBeenCalled();
  });
});
