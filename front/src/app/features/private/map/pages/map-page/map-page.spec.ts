import { signal } from '@angular/core';
import { SESSION_ACCESS } from '../../../../../shared/session/demo-session.service';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, Subject, throwError } from 'rxjs';
import { routes } from '../../../../../app.routes';
import { MapCanvas } from '../../components/map-canvas/map-canvas';
import { CHILE_CAMERA, Coordinates, RegionBoundaries } from '../../models/exploration';
import { ExplorationStateService } from '../../services/exploration-state.service';
import { GeolocationService, LocationError } from '../../services/geolocation.service';
import { MapPage } from './map-page';
import {
  PREFERENCES_STORAGE,
  PreferencesService,
} from '../../../settings/services/preferences.service';
import { DEFAULT_PREFERENCES } from '../../../settings/models/preferences';
import { EXPLORATION_LOCATIONS } from '../../data/locations.mock';

const boundaries: RegionBoundaries = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { countryId: 'CL', regionId: 'CL-RM' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-71, -34],
            [-70, -34],
            [-70, -33],
            [-71, -33],
            [-71, -34],
          ],
        ],
      },
    },
  ],
};

describe('Map exploration page', () => {
  let locate: ReturnType<typeof vi.fn<GeolocationService['locate']>>;
  beforeEach(() => {
    locate = vi.fn(() => of<Coordinates>([-70.6693, -33.4489]));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: SESSION_ACCESS, useValue: { isActive: signal(true), end: () => undefined } },
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: GeolocationService, useValue: { locate } },
        {
          provide: PREFERENCES_STORAGE,
          useValue: {
            load: () => ({ preferences: DEFAULT_PREFERENCES, issue: null }),
            save: () => true,
          },
        },
      ],
    });
  });
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('prioritizes a previously selected place over the default region on page creation', async () => {
    const state = TestBed.inject(ExplorationStateService);
    const place = EXPLORATION_LOCATIONS.find((location) => location.id === 'humedal-batuco')!;
    state.selectLocation(place);
    TestBed.inject(PreferencesService).setDefaultRegion('CL-LL');
    const fixture = TestBed.createComponent(MapPage);
    await fixture.whenStable();
    expect(state.locationId()).toBe(place.id);
    const canvas = fixture.debugElement.query(By.directive(MapCanvas))
      .componentInstance as MapCanvas;
    expect(canvas.initialCamera()).toEqual({ center: place.center, zoom: place.zoom });
    expect(locate).not.toHaveBeenCalled();
  });

  it('uses the default region on first entry with its existing reference camera and no GPS request', async () => {
    TestBed.inject(PreferencesService).setDefaultRegion('CL-LL');
    const fixture = TestBed.createComponent(MapPage);
    await fixture.whenStable();
    const state = TestBed.inject(ExplorationStateService);
    expect(state.locationId()).toBe('region-CL-LL');
    const canvas = fixture.debugElement.query(By.directive(MapCanvas))
      .componentInstance as MapCanvas;
    expect(canvas.initialCamera()).toEqual(state.camera());
    expect(locate).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('#location-query').value).toContain('Los Lagos');
  });

  it('retains a manually selected place and camera even if the preference later changes', async () => {
    const harness = await RouterTestingHarness.create('/mapa');
    const state = TestBed.inject(ExplorationStateService);
    state.setCamera({ center: [-70.84, -33.24], zoom: 13 });
    state.setFilters({ speciesId: 'siete-colores', habitatId: 'humedales' });
    await harness.navigateByUrl('/perfil');
    TestBed.inject(PreferencesService).setDefaultRegion('CL-MA');
    await harness.navigateByUrl('/mapa');
    await harness.fixture.whenStable();
    const canvas = harness.fixture.debugElement.query(By.directive(MapCanvas))
      .componentInstance as MapCanvas;
    expect(canvas.initialCamera()).toEqual({ center: [-70.84, -33.24], zoom: 13 });
    expect(state.filters()).toEqual({ speciesId: 'siete-colores', habitatId: 'humedales' });
    expect(state.locationId()).toBeNull();
    expect(locate).not.toHaveBeenCalled();
  });

  it('keeps an explicit Chile reset after returning from configuration', async () => {
    TestBed.inject(PreferencesService).setDefaultRegion('CL-LL');
    const harness = await RouterTestingHarness.create('/mapa');
    const state = TestBed.inject(ExplorationStateService);
    state.reset();
    await harness.navigateByUrl('/perfil');
    TestBed.inject(PreferencesService).setDefaultRegion('CL-MA');
    await harness.navigateByUrl('/mapa');
    const canvas = harness.fixture.debugElement.query(By.directive(MapCanvas))
      .componentInstance as MapCanvas;
    expect(state.locationId()).toBeNull();
    expect(canvas.initialCamera()).toEqual(CHILE_CAMERA);
  });

  it('does not request a position on entry and shows all catalog references', async () => {
    const fixture = TestBed.createComponent(MapPage);
    await fixture.whenStable();
    expect(locate).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelectorAll('.map-bird-link')).toHaveLength(12);
    expect(fixture.nativeElement.textContent).toContain('No son avistamientos');
    expect(fixture.nativeElement.textContent).toContain('WebGL 2');
  });

  it('searches locations, combines filters and returns from a species with its state preserved', async () => {
    const harness = await RouterTestingHarness.create('/mapa');
    const input = harness.routeNativeElement!.querySelector<HTMLInputElement>('#location-query')!;
    input.value = 'batuco';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelectorAll('.location-results button')).toHaveLength(
      1,
    );
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>('.location-results button')!
      .click();
    await harness.fixture.whenStable();
    const state = TestBed.inject(ExplorationStateService);
    expect(state.locationId()).toBe('humedal-batuco');
    for (const [id, value] of [
      ['map-species', 'siete-colores'],
      ['map-habitat', 'humedales'],
    ]) {
      const select = harness.routeNativeElement!.querySelector<HTMLSelectElement>('#' + id)!;
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      await harness.fixture.whenStable();
    }
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelectorAll('.map-bird-link')).toHaveLength(1);
    state.setCamera({ center: [-70.84, -33.24], zoom: 13 });
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('.map-bird-link')!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toBe('Siete colores');
    expect(harness.routeNativeElement!.querySelector('.back-link')?.textContent).toContain(
      'Volver al mapa',
    );
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('.back-link')!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(
      harness.routeNativeElement!.querySelector<HTMLInputElement>('#location-query')?.value,
    ).toBe('Humedal de Batuco');
    expect(
      harness.routeNativeElement!.querySelector<HTMLSelectElement>('#map-species')?.value,
    ).toBe('siete-colores');
    expect(
      harness.routeNativeElement!.querySelector<HTMLSelectElement>('#map-habitat')?.value,
    ).toBe('humedales');
    expect(harness.routeNativeElement!.querySelectorAll('.map-bird-link')).toHaveLength(1);
    const canvas = harness.fixture.debugElement.query(By.directive(MapCanvas))
      .componentInstance as MapCanvas;
    expect(canvas.initialCamera()).toEqual({ center: [-70.84, -33.24], zoom: 13 });
  });

  it('centers the authorized position and associates its region without preserving GPS coordinates', async () => {
    const fixture = TestBed.createComponent(MapPage);
    await fixture.whenStable();
    const button = fixture.nativeElement.querySelector(
      'app-map-toolbar .button',
    ) as HTMLButtonElement;
    button.click();
    TestBed.inject(HttpTestingController).expectOne('data/chile-regions.geojson').flush(boundaries);
    await fixture.whenStable();
    const canvas = fixture.debugElement.query(By.directive(MapCanvas))
      .componentInstance as MapCanvas;
    expect(canvas.userPosition()).toEqual([-70.6693, -33.4489]);
    expect(canvas.focusRequest()?.center).toEqual([-70.6693, -33.4489]);
    const state = TestBed.inject(ExplorationStateService);
    expect(state.locationId()).toBe('region-CL-RM');
    expect(state.camera().center).not.toEqual(canvas.userPosition());
    canvas.cameraChange.emit({ center: [-70.6693, -33.4489], zoom: 10 });
    expect(state.camera().center).not.toEqual(canvas.userPosition());
    expect(fixture.nativeElement.textContent).toContain('Ubicación encontrada');
    expect(button.disabled).toBe(false);
  });

  it.each(['denied', 'unavailable', 'unsupported', 'timeout'] as const)(
    'handles geolocation failure %s without breaking local search',
    async (reason) => {
      locate.mockReturnValue(throwError(() => new LocationError(reason)));
      const fixture = TestBed.createComponent(MapPage);
      await fixture.whenStable();
      (fixture.nativeElement.querySelector('app-map-toolbar .button') as HTMLButtonElement).click();
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector('.location-error')).toBeTruthy();
      expect(fixture.nativeElement.querySelectorAll('.map-bird-link')).toHaveLength(12);
      expect(fixture.nativeElement.querySelector('#location-query')).toBeTruthy();
      expect(TestBed.inject(ExplorationStateService).camera()).toEqual(CHILE_CAMERA);
    },
  );

  it('shows a location outside the supported regions without inventing local species', async () => {
    locate.mockReturnValue(of([2.35, 48.85]));
    const fixture = TestBed.createComponent(MapPage);
    await fixture.whenStable();
    (fixture.nativeElement.querySelector('app-map-toolbar .button') as HTMLButtonElement).click();
    TestBed.inject(HttpTestingController).expectOne('data/chile-regions.geojson').flush(boundaries);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('.map-bird-link')).toHaveLength(0);
    expect(fixture.nativeElement.textContent).toContain('No hay una región de Chile asociada');
  });

  it('ignores a pending geolocation result after a manual place selection', async () => {
    const pending = new Subject<Coordinates>();
    locate.mockReturnValue(pending);
    const fixture = TestBed.createComponent(MapPage);
    await fixture.whenStable();
    (fixture.nativeElement.querySelector('app-map-toolbar .button') as HTMLButtonElement).click();
    (fixture.nativeElement.querySelector('.location-results button') as HTMLButtonElement).click();
    await fixture.whenStable();
    pending.next([-70.6693, -33.4489]);
    expect(fixture.nativeElement.querySelector('.location-status')).toBeNull();
    const canvas = fixture.debugElement.query(By.directive(MapCanvas))
      .componentInstance as MapCanvas;
    expect(canvas.userPosition()).toBeNull();
    TestBed.inject(HttpTestingController).expectNone('data/chile-regions.geojson');
  });
});
