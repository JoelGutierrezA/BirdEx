import { signal } from '@angular/core';
import { SESSION_ACCESS } from '../../../../../shared/session/demo-session.service';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { routes } from '../../../../../app.routes';
import { EMPTY_COLLECTION_SNAPSHOT } from '../../models/collection';
import { COLLECTION_STORAGE, CollectionService } from '../../services/collection.service';
import { CollectionStorage } from '../../storage/collection-storage';

describe('Mi BirdEx interaction', () => {
  let storage: {
    load: ReturnType<typeof vi.fn<CollectionStorage['load']>>;
    save: ReturnType<typeof vi.fn<CollectionStorage['save']>>;
  };
  beforeEach(() => {
    storage = {
      load: vi.fn(() => of({ state: EMPTY_COLLECTION_SNAPSHOT, issue: null })),
      save: vi.fn(() => of(true)),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: SESSION_ACCESS, useValue: { isActive: signal(true), end: () => undefined } },
        provideHttpClient(),
        { provide: COLLECTION_STORAGE, useValue: storage },
      ],
    });
  });
  afterEach(() => vi.restoreAllMocks());

  async function settle(harness: RouterTestingHarness) {
    await harness.fixture.whenStable();
    harness.detectChanges();
  }
  async function fill(harness: RouterTestingHarness, selector: string, value: string) {
    const input = harness.routeNativeElement!.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle(harness);
  }

  it('shows only the main title and sighting link in the page heading', async () => {
    const harness = await RouterTestingHarness.create('/mi-birdex');
    const heading = harness.routeNativeElement!.querySelector('.page-heading')!;
    expect(heading.querySelector('h1')?.textContent).toBe('Mi BirdEx');
    expect(heading.querySelector('a')?.textContent?.trim()).toBe('Registrar avistamiento');
    expect(heading.querySelector('a')?.getAttribute('href')).toBe('/avistamientos/nuevo');
    expect(heading.querySelector('p, app-icon')).toBeNull();
    expect(heading.children).toHaveLength(2);
    expect(harness.routeNativeElement!.querySelector('app-collection-summary progress')).toBeNull();
  });

  it('omits the duplicate catalog and filters while preserving stored discoveries and lists', async () => {
    const state = {
      version: 1 as const,
      discoveredBirdIds: ['chucao', 'removed'],
      collections: [
        { id: 'saved', name: 'Guardada', description: '', birdIds: ['chucao', 'removed'] },
      ],
    };
    storage.load.mockReturnValue(of({ state, issue: null }));
    const harness = await RouterTestingHarness.create('/mi-birdex');
    const element = harness.routeNativeElement!;
    expect(
      element.querySelector(
        '.album-grid, .status-filters, .visible-count, app-bird-card, app-collection-bird-card',
      ),
    ).toBeNull();
    expect(element.querySelector('.country-grid app-collection-card')).not.toBeNull();
    expect(element.querySelectorAll('.region-collections app-collection-card')).toHaveLength(16);
    expect(element.querySelector('.personal-collections')?.textContent).toContain('Guardada');
    const service = TestBed.inject(CollectionService);
    expect(service.birds()).toHaveLength(12);
    expect(service.personalCollections()).toEqual(state.collections);
    expect(service.isManuallyDiscovered('removed')).toBe(true);
    expect(element.querySelector('[data-testid="discovered-total"]')?.textContent).toBe('1');
    const region = service.collections().find((view) => view.kind === 'region')!;
    element.querySelector<HTMLButtonElement>('.region-collections .collection-open')!.click();
    await settle(harness);
    expect(element.querySelector('.active-collection h3')?.textContent).toBe(region.name);
    expect(element.querySelector<HTMLSelectElement>('#collection-select')?.value).toBe(region.id);
    expect(service.personalCollections()).toEqual(state.collections);
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('reflects detail discoveries in catalog badges and Mi BirdEx', async () => {
    const harness = await RouterTestingHarness.create('/aves?q=chucao');
    expect(
      harness.routeNativeElement!.querySelector('app-discovery-status')?.textContent,
    ).toContain('Pendiente');
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('.card-link')!.click();
    await settle(harness);
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>('app-discovery-toggle button')!
      .click();
    await settle(harness);
    expect(
      harness
        .routeNativeElement!.querySelector('app-discovery-toggle button')
        ?.getAttribute('aria-pressed'),
    ).toBe('true');
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('.back-link')!.click();
    await settle(harness);
    expect(TestBed.inject(Router).url).toContain('q=chucao');
    expect(
      harness.routeNativeElement!.querySelector('app-discovery-status')?.textContent,
    ).toContain('Descubierta');
    await harness.navigateByUrl('/mi-birdex');
    expect(
      harness.routeNativeElement!.querySelector('[data-testid="discovered-total"]')?.textContent,
    ).toBe('1');
    expect(
      harness.routeNativeElement!.querySelector('.country-grid .progress-label')?.textContent,
    ).toContain('1 de 12');
    await harness.navigateByUrl('/aves/chucao');
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>('app-discovery-toggle button')!
      .click();
    await settle(harness);
    await harness.navigateByUrl('/mi-birdex');
    expect(
      harness.routeNativeElement!.querySelector('[data-testid="discovered-total"]')?.textContent,
    ).toBe('0');
    expect(
      harness.routeNativeElement!.querySelector('[data-testid="pending-total"]')?.textContent,
    ).toBe('12');
  });

  it('creates and edits a list through the form, adding and removing species', async () => {
    const harness = await RouterTestingHarness.create('/mi-birdex');
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>('.section-heading .button')!
      .click();
    await settle(harness);
    await fill(harness, '#collection-name', 'Bosque');
    await fill(harness, '#collection-description', 'Aves que quiero conocer');
    for (const id of ['chucao', 'chincol'])
      harness
        .routeNativeElement!.querySelector<HTMLInputElement>(
          `input[type="checkbox"][value="${id}"]`,
        )!
        .click();
    harness
      .routeNativeElement!.querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle(harness);
    expect(harness.routeNativeElement!.querySelector('dialog')).toBeNull();
    expect(harness.routeNativeElement!.querySelector('.active-collection h3')?.textContent).toBe(
      'Bosque',
    );
    expect(TestBed.inject(CollectionService).personalCollections()[0].birdIds).toEqual([
      'chucao',
      'chincol',
    ]);
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>('.active-collection .text-button')!
      .click();
    await settle(harness);
    expect(
      harness.routeNativeElement!.querySelector<HTMLInputElement>('#collection-name')?.value,
    ).toBe('Bosque');
    await fill(harness, '#collection-name', 'Favoritas');
    await fill(harness, '#collection-description', 'Lista editada');
    for (const id of ['chucao', 'condor-andino'])
      harness
        .routeNativeElement!.querySelector<HTMLInputElement>(
          `input[type="checkbox"][value="${id}"]`,
        )!
        .click();
    harness
      .routeNativeElement!.querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle(harness);
    expect(harness.routeNativeElement!.querySelector('.active-collection h3')?.textContent).toBe(
      'Favoritas',
    );
    expect(TestBed.inject(CollectionService).personalCollections()[0]).toMatchObject({
      name: 'Favoritas',
      description: 'Lista editada',
      birdIds: ['chincol', 'condor-andino'],
    });
  });

  it('requires confirmation to delete a list and preserves global discoveries', async () => {
    const service = TestBed.inject(CollectionService);
    const id = service.createCollection({
      name: 'Favoritas',
      description: '',
      birdIds: ['chucao'],
    });
    service.setDiscovered('chucao', true);
    const harness = await RouterTestingHarness.create(`/mi-birdex?collection=custom:${id}`);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>(
        'button[aria-label="Eliminar colección: Favoritas"]',
      )!
      .click();
    await settle(harness);
    expect(service.personalCollections()).toHaveLength(1);
    confirm.mockReturnValue(true);
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>(
        'button[aria-label="Eliminar colección: Favoritas"]',
      )!
      .click();
    await settle(harness);
    expect(service.personalCollections()).toHaveLength(0);
    expect(service.isDiscovered('chucao')).toBe(true);
    expect(TestBed.inject(Router).url).toBe('/mi-birdex');
    expect(
      harness.routeNativeElement!.querySelector('[data-testid="discovered-total"]')?.textContent,
    ).toBe('1');
  });

  it('preserves the return from an existing species link to the selected collection summary', async () => {
    const service = TestBed.inject(CollectionService);
    service.setDiscovered('chucao', true);
    const id = service.createCollection({
      name: 'Bosque',
      description: '',
      birdIds: ['chucao', 'chincol'],
    });
    const harness = await RouterTestingHarness.create(
      `/aves/chucao?from=collection&collection=custom:${id}&status=discovered`,
    );
    expect(harness.routeNativeElement!.querySelector('.back-link')?.textContent).toContain(
      'Volver a Mi BirdEx',
    );
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('.back-link')!.click();
    await settle(harness);
    expect(
      harness.routeNativeElement!.querySelector<HTMLSelectElement>('#collection-select')?.value,
    ).toBe(`custom:${id}`);
    expect(harness.routeNativeElement!.querySelector('.active-collection h3')?.textContent).toBe(
      'Bosque',
    );
    expect(
      harness.routeNativeElement!.querySelector('.active-collection .progress-label')?.textContent,
    ).toContain('1 de 2');
    expect(harness.routeNativeElement!.querySelector('.status-filters, .album-grid')).toBeNull();
  });

  it('handles empty collections, invalid URL filters and canceling a form', async () => {
    const service = TestBed.inject(CollectionService);
    const id = service.createCollection({ name: 'Vacía', description: '', birdIds: [] });
    const harness = await RouterTestingHarness.create(`/mi-birdex?collection=custom:${id}`);
    expect(harness.routeNativeElement!.querySelectorAll('app-collection-bird-card')).toHaveLength(
      0,
    );
    expect(
      harness
        .routeNativeElement!.querySelector('.active-collection progress')
        ?.getAttribute('value'),
    ).toBe('0');
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>('.active-collection .text-button')!
      .click();
    await settle(harness);
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>(
        'button[aria-label="Cerrar formulario"]',
      )!
      .click();
    await settle(harness);
    expect(service.personalCollections()).toHaveLength(1);
    await harness.navigateByUrl('/mi-birdex?collection=missing&status=invalid');
    expect(harness.routeNativeElement!.querySelector('.album-grid')).toBeNull();
    expect(
      harness.routeNativeElement!.querySelector<HTMLSelectElement>('#collection-select')?.value,
    ).toBe('country:CL');
  });

  it('keeps a whitespace-only name in the form without creating a collection', async () => {
    const harness = await RouterTestingHarness.create('/mi-birdex');
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>('.section-heading .button')!
      .click();
    await settle(harness);
    await fill(harness, '#collection-name', '   ');
    harness
      .routeNativeElement!.querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle(harness);
    expect(
      harness.routeNativeElement!.querySelector('#collection-form-error')?.textContent,
    ).toContain('Escribe un nombre');
    expect(
      harness.routeNativeElement!.querySelector('#collection-name')?.getAttribute('aria-invalid'),
    ).toBe('true');
    expect(TestBed.inject(CollectionService).personalCollections()).toHaveLength(0);
    expect(harness.routeNativeElement!.querySelector('dialog')).toBeTruthy();
  });

  it('shows a storage warning while allowing discoveries in memory', async () => {
    storage.load.mockReturnValue(of({ state: EMPTY_COLLECTION_SNAPSHOT, issue: 'unavailable' }));
    storage.save.mockReturnValue(of(false));
    const harness = await RouterTestingHarness.create('/aves/chucao');
    expect(
      harness.routeNativeElement!.querySelector('app-collection-storage-notice')?.textContent,
    ).toContain('No pudimos guardar');
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>('app-discovery-toggle button')!
      .click();
    await settle(harness);
    await harness.navigateByUrl('/mi-birdex');
    expect(
      harness.routeNativeElement!.querySelector('[data-testid="discovered-total"]')?.textContent,
    ).toBe('1');
  });
});
