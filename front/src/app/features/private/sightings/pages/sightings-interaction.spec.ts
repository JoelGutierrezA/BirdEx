import { signal } from '@angular/core';
import { SESSION_ACCESS } from '../../../../shared/session/demo-session.service';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { routes } from '../../../../app.routes';
import {
  COLLECTION_STORAGE,
  CollectionService,
} from '../../collection/services/collection.service';
import { MapCanvas } from '../../map/components/map-canvas/map-canvas';
import { GeolocationService, LocationError } from '../../map/services/geolocation.service';
import { LocationPicker } from '../components/location-picker/location-picker';
import { SightingForm } from '../components/sighting-form/sighting-form';
import { PersonalSighting, SightingDraft } from '../models/sighting';
import { localToday } from '../models/sighting-validation';
import { SIGHTING_REPOSITORY, SightingsService } from '../services/sightings.service';

describe('Personal sighting pages and forms', () => {
  const example: PersonalSighting = {
    id: 's1',
    birdId: 'chucao',
    observedOn: '2020-01-02',
    comments: 'Un canto',
    location: null,
    photoId: null,
    revision: 1,
    visibility: 'private',
  };
  let records: PersonalSighting[], nextId: number;
  let collectionSave: ReturnType<typeof vi.fn>;
  let locate: ReturnType<typeof vi.fn<GeolocationService['locate']>>;
  const result = () => ({ sightings: [...records], issue: null, cleanupPending: false });
  beforeEach(() => {
    records = [];
    nextId = 10;
    collectionSave = vi.fn(() => of(true));
    locate = vi.fn(() => of([2.3522, 48.8566] as const));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: SESSION_ACCESS, useValue: { isActive: signal(true), end: () => undefined } },
        provideHttpClient(),
        {
          provide: SIGHTING_REPOSITORY,
          useValue: {
            load: async () => result(),
            save: async (draft: SightingDraft, _photo: unknown, id?: string) => {
              const current = records.find((record) => record.id === id);
              const record: PersonalSighting = {
                ...draft,
                id: id ?? `s${++nextId}`,
                visibility: draft.visibility ?? 'private',
                photoId: current?.photoId ?? null,
                revision: (current?.revision ?? 0) + 1,
              };
              records = current
                ? records.map((entry) => (entry.id === id ? record : entry))
                : [...records, record];
              return { ...result(), id: record.id };
            },
            remove: async (id: string) => {
              records = records.filter((record) => record.id !== id);
              return result();
            },
            recover: async () => result(),
            getPhoto: async () => undefined,
          },
        },
        {
          provide: COLLECTION_STORAGE,
          useValue: {
            load: () =>
              of({
                issue: null,
                state: {
                  version: 1,
                  discoveredBirdIds: ['chincol'],
                  collections: [
                    {
                      id: 'legacy',
                      name: 'Anterior',
                      description: '',
                      birdIds: ['chucao', 'chincol'],
                    },
                  ],
                },
              }),
            save: collectionSave,
          },
        },
        { provide: GeolocationService, useValue: { locate } },
      ],
    });
  });
  async function settle(harness: RouterTestingHarness) {
    await harness.fixture.whenStable();
    harness.detectChanges();
  }
  async function start(path: string) {
    await TestBed.inject(SightingsService).ready;
    return RouterTestingHarness.create(path);
  }
  async function fill(harness: RouterTestingHarness, selector: string, value: string) {
    const input = harness.routeNativeElement!.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle(harness);
  }

  it('starts from a species with selection and local today, saves minimal data and updates Mi BirdEx', async () => {
    const harness = await start('/aves/chucao');
    harness
      .routeNativeElement!.querySelector<HTMLAnchorElement>('a[href^="/avistamientos/nuevo"]')!
      .click();
    await settle(harness);
    expect(
      harness.routeNativeElement!.querySelector<HTMLSelectElement>('#sighting-species')?.value,
    ).toBe('chucao');
    expect(
      harness.routeNativeElement!.querySelector<HTMLInputElement>('#sighting-date')?.value,
    ).toBe(localToday());
    expect(
      harness.routeNativeElement!.querySelector('#sighting-photo-camera')?.getAttribute('capture'),
    ).toBe('environment');
    harness
      .routeNativeElement!.querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toMatch(/^\/mis-avistamientos\/s/));
    await settle(harness);
    expect(harness.routeNativeElement!.textContent).toContain('sin ubicación');
    expect(TestBed.inject(SightingsService).count('chucao')).toBe(1);
    await harness.navigateByUrl('/mi-birdex');
    expect(
      harness.routeNativeElement!.querySelector('[data-testid="discovered-total"]')?.textContent,
    ).toBe('2');
    expect(harness.routeNativeElement!.querySelector('app-sighting-summary')).toBeNull();
    const register = harness.routeNativeElement!.querySelector<HTMLAnchorElement>(
      '.page-heading .register-button',
    )!;
    expect(register.textContent?.trim()).toBe('Registrar avistamiento');
    expect(register.querySelector('img')?.getAttribute('src')).toBe(
      'assets/Iconos/Icono%20Avistamiento.png',
    );
    register.click();
    await settle(harness);
    expect(TestBed.inject(Router).url).toBe('/avistamientos/nuevo');
    expect(locate).not.toHaveBeenCalled();
  });

  it('defaults to private, blocks public without location, and permits saving privately', async () => {
    const harness = await start('/avistamientos/nuevo?species=chucao');
    const privacy =
      harness.routeNativeElement!.querySelector<HTMLSelectElement>('#sighting-visibility')!;
    expect(privacy.value).toBe('private');
    privacy.value = 'public';
    privacy.dispatchEvent(new Event('change', { bubbles: true }));
    await settle(harness);
    expect(harness.routeNativeElement!.querySelector('#public-location-mode')).toBeTruthy();
    const submit = () =>
      harness
        .routeNativeElement!.querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    submit();
    await settle(harness);
    expect(harness.routeNativeElement!.querySelector('[role="alert"]')?.textContent).toContain(
      'ubicación',
    );
    expect(document.activeElement).toBe(privacy);
    expect(TestBed.inject(SightingsService).records()).toHaveLength(0);
    privacy.value = 'private';
    privacy.dispatchEvent(new Event('change', { bubbles: true }));
    await settle(harness);
    submit();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toMatch(/^\/mis-avistamientos\/s/));
    expect(TestBed.inject(SightingsService).records()[0]).toMatchObject({
      visibility: 'private',
      location: null,
      photoId: null,
    });
  });
  it('validates required species and future dates without losing the form', async () => {
    const harness = await start('/avistamientos/nuevo');
    const submit = () =>
      harness
        .routeNativeElement!.querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    submit();
    await settle(harness);
    expect(harness.routeNativeElement!.querySelector('[role="alert"]')?.textContent).toContain(
      'Selecciona',
    );
    const select =
      harness.routeNativeElement!.querySelector<HTMLSelectElement>('#sighting-species')!;
    select.value = 'chucao';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await settle(harness);
    await fill(harness, '#sighting-date', '9999-12-31');
    submit();
    await settle(harness);
    expect(harness.routeNativeElement!.querySelector('[role="alert"]')?.textContent).toContain(
      'posterior a hoy',
    );
    expect(
      harness.routeNativeElement!.querySelector<HTMLInputElement>('#sighting-date')?.value,
    ).toBe('9999-12-31');
    expect(TestBed.inject(SightingsService).records()).toHaveLength(0);
  });

  it('filters records by species, photo and location and orders their observation dates', async () => {
    records = [
      example,
      {
        ...example,
        id: 's2',
        birdId: 'chincol',
        observedOn: '2020-01-03',
        location: { latitude: 48, longitude: 2, name: 'París' },
        photoId: 'p2',
      },
    ];
    const harness = await start('/mis-avistamientos');
    expect(
      harness.routeNativeElement!.querySelector('app-sighting-card h2')?.textContent,
    ).toContain('Chincol');
    for (const [id, value] of [
      ['history-species', 'chucao'],
      ['history-photo', 'without'],
      ['history-location', 'without'],
    ]) {
      const select = harness.routeNativeElement!.querySelector<HTMLSelectElement>('#' + id)!;
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      await settle(harness);
    }
    expect(harness.routeNativeElement!.querySelectorAll('app-sighting-card')).toHaveLength(1);
    expect(
      harness.routeNativeElement!.querySelector('app-sighting-card h2')?.textContent,
    ).toContain('Chucao');
    await harness.navigateByUrl('/mis-avistamientos?order=oldest');
    expect(
      harness.routeNativeElement!.querySelector('app-sighting-card h2')?.textContent,
    ).toContain('Chucao');
    await harness.navigateByUrl('/mis-avistamientos/missing');
    expect(harness.routeNativeElement!.textContent).toContain('No encontramos este avistamiento');
  });

  it('requires deletion confirmation and can retain the final automatic discovery', async () => {
    records = [example];
    const harness = await start('/mis-avistamientos/s1');
    const open = async () => {
      harness.routeNativeElement!.querySelector<HTMLButtonElement>('.page-heading button')!.click();
      await settle(harness);
    };
    await open();
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>('app-delete-sighting .actions button')!
      .click();
    await settle(harness);
    expect(TestBed.inject(SightingsService).records()).toHaveLength(1);
    await open();
    expect(
      harness.routeNativeElement!.querySelector<HTMLInputElement>('app-delete-sighting input')
        ?.checked,
    ).toBe(true);
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>('app-delete-sighting .confirm')!
      .click();
    await vi.waitFor(() => expect(TestBed.inject(SightingsService).records()).toHaveLength(0));
    await settle(harness);
    expect(TestBed.inject(CollectionService).isManuallyDiscovered('chucao')).toBe(true);
    expect(TestBed.inject(CollectionService).personalCollections()[0].id).toBe('legacy');
  });

  it('allows leaving the species pending when its final record is deleted', async () => {
    records = [example];
    const harness = await start('/mis-avistamientos/s1');
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('.page-heading button')!.click();
    await settle(harness);
    harness
      .routeNativeElement!.querySelector<HTMLInputElement>('app-delete-sighting input')!
      .click();
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>('app-delete-sighting .confirm')!
      .click();
    await vi.waitFor(() => expect(TestBed.inject(SightingsService).records()).toHaveLength(0));
    expect(TestBed.inject(CollectionService).isDiscovered('chucao')).toBe(false);
  });

  it('keeps the record and confirmation open if preserving discovery cannot be persisted', async () => {
    records = [example];
    collectionSave.mockReturnValue(of(false));
    const harness = await start('/mis-avistamientos/s1');
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('.page-heading button')!.click();
    await settle(harness);
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>('app-delete-sighting .confirm')!
      .click();
    await vi.waitFor(() =>
      expect(harness.routeNativeElement!.textContent).toContain('No pudimos conservar'),
    );
    expect(TestBed.inject(SightingsService).records()).toHaveLength(1);
    expect(TestBed.inject(CollectionService).isManuallyDiscovered('chucao')).toBe(false);
    expect(harness.routeNativeElement!.querySelector('app-delete-sighting input')).toBeTruthy();
  });

  it('reuses map point selection and geolocation only after explicit interaction', async () => {
    const service = TestBed.inject(SightingsService);
    await service.ready;
    const fixture = TestBed.createComponent(SightingForm);
    fixture.componentRef.setInput('birds', service.birds());
    fixture.componentRef.setInput('initialBirdId', 'chucao');
    const saved = vi.fn();
    fixture.componentInstance.save.subscribe(saved);
    await fixture.whenStable();
    expect(locate).not.toHaveBeenCalled();
    const buttons = fixture.nativeElement.querySelectorAll(
      '.location-actions button',
    ) as NodeListOf<HTMLButtonElement>;
    buttons[1].click();
    await fixture.whenStable();
    const canvas = fixture.debugElement.query(By.directive(MapCanvas))
      .componentInstance as MapCanvas;
    expect(canvas.pointSelection()).toBe(true);
    canvas.pointSelect.emit([2.35, 48.85]);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('#sighting-latitude').value).toBe('48.850000');
    // Los eventos DOM de los controles no deben sustituir el objeto de ubicación.
    fixture.nativeElement
      .querySelector('#sighting-latitude')
      .dispatchEvent(new Event('change', { bubbles: true }));
    const canceled = vi.fn();
    fixture.componentInstance.cancelForm.subscribe(canceled);
    fixture.nativeElement
      .querySelector('#sighting-photo-file')
      .dispatchEvent(new Event('cancel', { bubbles: true }));
    await fixture.whenStable();
    expect(canceled).not.toHaveBeenCalled();
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(saved.mock.lastCall![0].draft.location).toMatchObject({
      latitude: 48.85,
      longitude: 2.35,
    });
    buttons[0].click();
    await fixture.whenStable();
    expect(locate).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('#sighting-latitude').value).toBe('48.856600');
  });

  it('allows a record without location after denied geolocation', async () => {
    locate.mockReturnValue(throwError(() => new LocationError('denied')));
    const service = TestBed.inject(SightingsService);
    await service.ready;
    const fixture = TestBed.createComponent(SightingForm);
    fixture.componentRef.setInput('birds', service.birds());
    fixture.componentRef.setInput('initialBirdId', 'chucao');
    const saved = vi.fn();
    fixture.componentInstance.save.subscribe(saved);
    await fixture.whenStable();
    fixture.nativeElement.querySelector('.location-actions button').click();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No autorizaste');
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(saved.mock.lastCall![0].draft.location).toBeNull();
  });
});
