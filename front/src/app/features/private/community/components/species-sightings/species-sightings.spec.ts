import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { BehaviorSubject } from 'rxjs';
import { routes } from '../../../../../app.routes';
import { SESSION_ACCESS } from '../../../../../shared/session/demo-session.service';
import { CommunitySource, ObserverSource } from '../../models/community';
import { MOCK_OBSERVERS } from '../../data/observers.mock';
import { MapCanvas } from '../../../map/components/map-canvas/map-canvas';

describe('Species community list and map integration', () => {
  let observers: BehaviorSubject<readonly ObserverSource[]>;
  beforeEach(() => {
    observers = new BehaviorSubject(MOCK_OBSERVERS);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideRouter(routes),
        { provide: SESSION_ACCESS, useValue: { isActive: signal(true), end: () => undefined } },
        { provide: CommunitySource, useValue: { observers: () => observers.asObservable() } },
      ],
    });
  });
  async function settle(h: RouterTestingHarness) {
    await h.fixture.whenStable();
    h.detectChanges();
  }
  async function start(id = 'chucao') {
    const h = await RouterTestingHarness.create('/aves/' + id);
    await settle(h);
    return h;
  }
  it('preserves species information and personal summary, selects the latest mappable encounter and allows protected selection without navigation', async () => {
    const h = await start();
    const element = h.routeNativeElement!;
    expect(element.querySelector('h1')?.textContent).toBe('Chucao');
    expect(element.querySelector('.description')?.textContent?.trim()).toBeTruthy();
    expect(element.querySelector('app-sighting-summary')).toBeTruthy();
    expect(element.querySelector('.distribution')).toBeTruthy();
    expect(
      element.querySelectorAll('app-species-sightings app-community-sighting-card'),
    ).toHaveLength(2);
    const selected = element.querySelector('app-species-sightings article.selected')!;
    expect(selected.querySelector('time')?.dateTime).toBe('2025-01-08');
    const canvas = h.fixture.debugElement.query(By.directive(MapCanvas))
      .componentInstance as MapCanvas;
    expect(canvas.selectedPoint()).toEqual([-70.65, -33.45]);
    const buttons = element.querySelectorAll<HTMLButtonElement>('.select-sighting');
    expect(buttons[0].tabIndex).toBe(0);
    buttons[0].click();
    await settle(h);
    expect(TestBed.inject(Router).url).toBe('/aves/chucao');
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
    expect(h.fixture.debugElement.query(By.directive(MapCanvas))).toBeNull();
    expect(element.querySelector('app-public-sighting-map')?.textContent).toContain(
      'Ubicación protegida',
    );
    expect(element.textContent).not.toContain('-33.45678');
  });
  it('handles all-protected records, species changes, empty and missing species without stale pins', async () => {
    observers.next(
      MOCK_OBSERVERS.map((observer) => ({
        ...observer,
        sightings: observer.sightings.map((record) => ({
          ...record,
          publicLocationMode: 'hidden',
        })),
      })),
    );
    const h = await start();
    expect(h.fixture.debugElement.query(By.directive(MapCanvas))).toBeNull();
    expect(h.routeNativeElement!.querySelector('article.selected')).toBeNull();
    expect(h.routeNativeElement!.querySelector('app-public-sighting-map')?.textContent).toContain(
      'Sin ubicación pública seleccionada',
    );
    await h.navigateByUrl('/aves/chincol');
    await settle(h);
    expect(
      h.routeNativeElement!.querySelectorAll('app-species-sightings app-community-sighting-card'),
    ).toHaveLength(1);
    await h.navigateByUrl('/aves/siete-colores');
    await settle(h);
    expect(h.routeNativeElement!.textContent).toContain(
      'Aún no hay avistamientos públicos de esta especie',
    );
    expect(h.fixture.debugElement.query(By.directive(MapCanvas))).toBeNull();
    await h.navigateByUrl('/aves/missing');
    await settle(h);
    expect(h.routeNativeElement!.querySelector('app-species-sightings')).toBeNull();
  });
  it('resets selection between species and removes records when observer privacy changes', async () => {
    const h = await start();
    h.routeNativeElement!.querySelector<HTMLButtonElement>('.select-sighting')!.click();
    await settle(h);
    await h.navigateByUrl('/aves/chincol');
    await settle(h);
    const canvas = h.fixture.debugElement.query(By.directive(MapCanvas))
      .componentInstance as MapCanvas;
    expect(canvas.selectedPoint()).toBeTruthy();
    observers.next(
      MOCK_OBSERVERS.map((observer) => ({ ...observer, profileVisibility: 'private' })),
    );
    await settle(h);
    expect(h.fixture.debugElement.query(By.directive(MapCanvas))).toBeNull();
    expect(
      h.routeNativeElement!.querySelector('app-species-sightings app-community-sighting-card'),
    ).toBeNull();
  });
  it('links to the public observer and sends a species query parameter to the explorer', async () => {
    const h = await start();
    const link = h.routeNativeElement!.querySelector<HTMLAnchorElement>('.more-sightings')!;
    expect(link.getAttribute('href')).toBe('/comunidad/avistamientos?especie=chucao');
    expect(
      h.routeNativeElement!.querySelector(
        'app-species-sightings a[href="/observadores/demo-brisa"]',
      ),
    ).toBeTruthy();
    h.routeNativeElement!.querySelector<HTMLAnchorElement>(
      'app-species-sightings a[href="/observadores/demo-brisa"]',
    )!.click();
    await settle(h);
    expect(h.routeNativeElement!.querySelector('h1')?.textContent).toBe('Brisa del Bosque');
  });
});
