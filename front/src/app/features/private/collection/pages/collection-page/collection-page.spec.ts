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

  it('marks and unmarks from the album with immediate counts and state filtering', async () => {
    const harness = await RouterTestingHarness.create('/mi-birdex');
    expect(
      harness.routeNativeElement!.querySelector('[data-testid="discovered-total"]')?.textContent,
    ).toBe('0');
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>('app-discovery-toggle button')!
      .click();
    await settle(harness);
    expect(
      harness.routeNativeElement!.querySelector('[data-testid="discovered-total"]')?.textContent,
    ).toBe('1');
    const buttons =
      harness.routeNativeElement!.querySelectorAll<HTMLButtonElement>('.status-filters button');
    buttons[1].click();
    await settle(harness);
    expect(harness.routeNativeElement!.querySelectorAll('app-collection-bird-card')).toHaveLength(
      1,
    );
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>('app-discovery-toggle button')!
      .click();
    await settle(harness);
    expect(harness.routeNativeElement!.querySelectorAll('app-collection-bird-card')).toHaveLength(
      0,
    );
    expect(
      harness.routeNativeElement!.querySelector('[data-testid="pending-total"]')?.textContent,
    ).toBe('12');
    expect(harness.routeNativeElement!.querySelector('.empty-state')?.textContent).toContain(
      'otro filtro',
    );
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
    await harness.navigateByUrl('/mi-birdex?status=discovered');
    expect(harness.routeNativeElement!.querySelectorAll('app-collection-bird-card')).toHaveLength(
      1,
    );
    expect(
      harness.routeNativeElement!.querySelector('app-collection-bird-card h3')?.textContent,
    ).toBe('Chucao');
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
    expect(harness.routeNativeElement!.querySelectorAll('app-collection-bird-card')).toHaveLength(
      2,
    );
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

  it('returns from a species to the selected collection and active state filter', async () => {
    const service = TestBed.inject(CollectionService);
    service.setDiscovered('chucao', true);
    const id = service.createCollection({
      name: 'Bosque',
      description: '',
      birdIds: ['chucao', 'chincol'],
    });
    const harness = await RouterTestingHarness.create(
      `/mi-birdex?collection=custom:${id}&status=discovered`,
    );
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('.card-link')!.click();
    await settle(harness);
    expect(harness.routeNativeElement!.querySelector('.back-link')?.textContent).toContain(
      'Volver a Mi BirdEx',
    );
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('.back-link')!.click();
    await settle(harness);
    expect(
      harness.routeNativeElement!.querySelector<HTMLSelectElement>('#collection-select')?.value,
    ).toBe(`custom:${id}`);
    expect(harness.routeNativeElement!.querySelectorAll('app-collection-bird-card')).toHaveLength(
      1,
    );
    expect(
      harness
        .routeNativeElement!.querySelector('.status-filters button[aria-pressed="true"]')
        ?.textContent?.trim(),
    ).toBe('Descubiertas');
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
      .routeNativeElement!.querySelector<HTMLButtonElement>('.empty-state .text-button')!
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
    expect(harness.routeNativeElement!.querySelectorAll('app-collection-bird-card')).toHaveLength(
      12,
    );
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
    const harness = await RouterTestingHarness.create('/mi-birdex');
    expect(
      harness.routeNativeElement!.querySelector('app-collection-storage-notice')?.textContent,
    ).toContain('No pudimos guardar');
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>('app-discovery-toggle button')!
      .click();
    await settle(harness);
    expect(
      harness.routeNativeElement!.querySelector('[data-testid="discovered-total"]')?.textContent,
    ).toBe('1');
  });
});
