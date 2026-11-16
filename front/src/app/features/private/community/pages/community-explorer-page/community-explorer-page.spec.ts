import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { routes } from '../../../../../app.routes';
import { NavigationContext } from '../../../../../layouts/internal-layout/navigation-context';
import { SESSION_ACCESS } from '../../../../../shared/session/demo-session.service';
import { ExplorationService } from '../../../map/services/exploration.service';
import { CommunitySource, ObserverSource } from '../../models/community';
import { MOCK_OBSERVERS } from '../../data/observers.mock';

describe('Community explorer navigation and controls', () => {
  let observers: BehaviorSubject<readonly ObserverSource[]>;
  beforeEach(() => {
    observers = new BehaviorSubject(MOCK_OBSERVERS);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        { provide: SESSION_ACCESS, useValue: { isActive: signal(true), end: () => undefined } },
        { provide: CommunitySource, useValue: { observers: () => observers.asObservable() } },
        {
          provide: ExplorationService,
          useValue: { findRegionAt: () => of({ countryId: 'CL', regionId: 'CL-RM' }) },
        },
      ],
    });
  });
  async function settle(h: RouterTestingHarness) {
    await h.fixture.whenStable();
    h.detectChanges();
  }
  async function start() {
    const h = await RouterTestingHarness.create('/comunidad/avistamientos');
    await settle(h);
    return h;
  }
  async function fill(h: RouterTestingHarness, id: string, value: string) {
    const input = h.routeNativeElement!.querySelector<HTMLInputElement | HTMLSelectElement>(
      '#' + id,
    )!;
    input.value = value;
    input.dispatchEvent(
      new Event(input.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
    );
    await settle(h);
  }
  it('opens the shared detail without changing combined filters, order or page and restores focus on Escape', async () => {
    const observer = MOCK_OBSERVERS[0];
    observers.next([
      {
        ...observer,
        sightings: Array.from({ length: 23 }, (_, i) => ({
          ...observer.sightings[0],
          id: 'detail-test-' + i,
          observedOn: '2025-01-' + (i + 1).toString().padStart(2, '0'),
        })),
      },
    ]);
    const h = await start();
    await fill(h, 'community-search', 'Scelorchilus');
    await fill(h, 'community-species', 'chucao');
    await fill(h, 'community-region', 'CL-RM');
    await fill(h, 'community-from', '2025-01-01');
    await fill(h, 'community-to', '2025-01-23');
    await fill(h, 'community-order', 'oldest');
    h.routeNativeElement!.querySelectorAll<HTMLButtonElement>('.pagination button')[1].click();
    await settle(h);
    const state = () =>
      Array.from(
        h.routeNativeElement!.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
          '.filters input, .filters select',
        ),
        (input) => input.value,
      );
    const filters = state();
    const opener = h.routeNativeElement!.querySelector<HTMLButtonElement>(
      '.results-grid .detail-button',
    )!;
    opener.click();
    await settle(h);
    const dialog = h.routeNativeElement!.querySelector('dialog')!;
    expect(dialog.open).toBe(true);
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.textContent).toContain('detail-test-10');
    expect(dialog.textContent).toContain('Scelorchilus rubecula');
    expect(dialog.textContent).toContain('Ejemplo ficticio: un canto');
    expect(dialog.querySelector('app-photo-credit a')).toBeTruthy();
    expect(h.routeNativeElement!.querySelector('.explorer-page')!.hasAttribute('inert')).toBe(true);
    expect(document.activeElement).toBe(dialog.querySelector('.close-button'));
    dialog.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
    await settle(h);
    expect(h.routeNativeElement!.querySelector('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
    expect(h.routeNativeElement!.querySelector('.explorer-page')!.hasAttribute('inert')).toBe(
      false,
    );
    expect(state()).toEqual(filters);
    expect(h.routeNativeElement!.querySelector('.pagination')!.textContent).toContain(
      'Página 2 de 3',
    );
    expect(
      h.routeNativeElement!.querySelectorAll('.results-grid > app-community-sighting-card'),
    ).toHaveLength(10);
    expect(TestBed.inject(Router).url).toBe('/comunidad/avistamientos');
  });
  it('shows only the selected public record and removes the dialog when its authorization disappears', async () => {
    const h = await start();
    h.routeNativeElement!.querySelectorAll<HTMLButtonElement>(
      '.results-grid .detail-button',
    )[1].click();
    await settle(h);
    const dialog = h.routeNativeElement!.querySelector('dialog')!;
    expect(dialog.textContent).toContain('horizonte-2');
    expect(dialog.textContent).toContain('Ubicación protegida');
    for (const secret of ['-33.45678', '-70.65432', 'brisa-privado', 'reserva-1', 'photoId'])
      expect(dialog.textContent).not.toContain(secret);
    observers.next(
      MOCK_OBSERVERS.map((observer) => ({ ...observer, profileVisibility: 'private' })),
    );
    await settle(h);
    expect(h.routeNativeElement!.querySelector('dialog')).toBeNull();
    expect(h.routeNativeElement!.querySelector('.explorer-page')!.hasAttribute('inert')).toBe(
      false,
    );
  });
  it('navigates from the same detail component to species and observers', async () => {
    const h = await start();
    h.routeNativeElement!.querySelector<HTMLButtonElement>('.results-grid .detail-button')!.click();
    await settle(h);
    const opener = h.routeNativeElement!.querySelector<HTMLButtonElement>(
      '.results-grid .detail-button',
    )!;
    h.routeNativeElement!.querySelector<HTMLButtonElement>('dialog .close-button')!.click();
    await settle(h);
    expect(document.activeElement).toBe(opener);
    opener.click();
    await settle(h);
    h.routeNativeElement!.querySelector<HTMLAnchorElement>(
      'dialog a[href="/aves/condor-andino"]',
    )!.click();
    await settle(h);
    expect(TestBed.inject(Router).url).toBe('/aves/condor-andino');
    await h.navigateByUrl('/comunidad/avistamientos');
    await settle(h);
    h.routeNativeElement!.querySelector<HTMLButtonElement>('.results-grid .detail-button')!.click();
    await settle(h);
    h.routeNativeElement!.querySelector<HTMLAnchorElement>(
      'dialog a[href="/observadores/demo-horizonte"]',
    )!.click();
    await settle(h);
    expect(TestBed.inject(Router).url).toBe('/observadores/demo-horizonte');
    expect(h.routeNativeElement!.querySelector('h1')!.textContent).toBe('Horizonte Austral');
  });
  it('preselects valid species from the URL and ignores invalid IDs without disabling other filters', async () => {
    const h = await RouterTestingHarness.create('/comunidad/avistamientos?especie=chucao');
    await settle(h);
    expect(
      h.routeNativeElement!.querySelector<HTMLSelectElement>('#community-species')!.value,
    ).toBe('chucao');
    expect(h.routeNativeElement!.querySelectorAll('app-community-sighting-card')).toHaveLength(2);
    await fill(h, 'community-region', 'CL-RM');
    expect(h.routeNativeElement!.querySelectorAll('app-community-sighting-card')).toHaveLength(1);
    await h.navigateByUrl('/comunidad/avistamientos?especie=unknown');
    await settle(h);
    expect(
      h.routeNativeElement!.querySelector<HTMLSelectElement>('#community-species')!.value,
    ).toBe('');
    // The valid regional filter remains combined with the query-provided species filter.
    expect(h.routeNativeElement!.querySelector<HTMLSelectElement>('#community-region')!.value).toBe(
      'CL-RM',
    );
    await h.navigateByUrl('/comunidad/avistamientos?especie=siete-colores');
    await settle(h);
    expect(
      h.routeNativeElement!.querySelector<HTMLSelectElement>('#community-species')!.value,
    ).toBe('siete-colores');
    expect(h.routeNativeElement!.textContent).toContain('No hay coincidencias');
  });
  it('opens from Home, keeps Home active and returns without adding primary navigation', async () => {
    const h = await RouterTestingHarness.create('/home');
    await settle(h);
    expect(h.routeNativeElement!.querySelectorAll('app-community-sighting-row')).toHaveLength(5);
    h.routeNativeElement!.querySelector<HTMLAnchorElement>(
      'a[href="/comunidad/avistamientos"]',
    )!.click();
    await settle(h);
    expect(TestBed.inject(Router).url).toBe('/comunidad/avistamientos');
    expect(TestBed.inject(NavigationContext).section()?.id).toBe('home');
    expect(h.routeNativeElement!.querySelector('h1')?.textContent).toBe(
      'Avistamientos de la comunidad',
    );
    h.routeNativeElement!.querySelector<HTMLAnchorElement>('.back-link')!.click();
    await settle(h);
    expect(TestBed.inject(Router).url).toBe('/home');
  });
  it('combines filters, protects hidden locations, displays authorized comments and clears filters', async () => {
    const h = await start();
    expect(h.routeNativeElement!.querySelectorAll('app-community-sighting-card')).toHaveLength(5);
    expect(h.routeNativeElement!.textContent).toContain('Ubicación protegida');
    expect(h.routeNativeElement!.textContent).toContain('Ejemplo ficticio: un canto');
    expect(h.routeNativeElement!.textContent).not.toContain('-33.45678');
    await fill(h, 'community-search', 'Scelorchilus');
    await fill(h, 'community-species', 'chucao');
    await fill(h, 'community-region', 'CL-RM');
    await fill(h, 'community-from', '2025-01-08');
    await fill(h, 'community-to', '2025-01-08');
    expect(h.routeNativeElement!.querySelectorAll('app-community-sighting-card')).toHaveLength(1);
    await fill(h, 'community-to', '2024-01-01');
    expect(h.routeNativeElement!.querySelector('[role="alert"]')).toBeTruthy();
    expect(h.routeNativeElement!.textContent).toContain('No hay coincidencias');
    h.routeNativeElement!.querySelector<HTMLButtonElement>('.clear-button')!.click();
    await settle(h);
    expect(h.routeNativeElement!.querySelectorAll('app-community-sighting-card')).toHaveLength(5);
    await fill(h, 'community-order', 'oldest');
    expect(h.routeNativeElement!.querySelector('time')?.dateTime).toBe('2025-01-08');
  });
  it('pages after ordering, resets on filters and clamps when records disappear', async () => {
    const observer = MOCK_OBSERVERS[0];
    observers.next([
      {
        ...observer,
        sightings: Array.from({ length: 23 }, (_, i) => ({
          ...observer.sightings[0],
          id: 'test-' + i,
          observedOn: '2025-01-' + (i + 1).toString().padStart(2, '0'),
        })),
      },
    ]);
    const h = await start();
    expect(h.routeNativeElement!.querySelectorAll('app-community-sighting-card')).toHaveLength(10);
    const next = () =>
      h.routeNativeElement!.querySelectorAll<HTMLButtonElement>('.pagination button')[1].click();
    next();
    await settle(h);
    next();
    await settle(h);
    expect(h.routeNativeElement!.querySelectorAll('app-community-sighting-card')).toHaveLength(3);
    expect(h.routeNativeElement!.querySelector('.pagination')?.textContent).toContain(
      'Página 3 de 3',
    );
    await fill(h, 'community-search', 'chucao');
    expect(h.routeNativeElement!.querySelector('.pagination')?.textContent).toContain(
      'Página 1 de 3',
    );
    next();
    await settle(h);
    observers.next([observer]);
    await settle(h);
    expect(h.routeNativeElement!.querySelector('.pagination')?.textContent).toContain(
      'Página 1 de 1',
    );
    expect(h.routeNativeElement!.querySelectorAll('app-community-sighting-card')).toHaveLength(2);
  });
  it('navigates to public profiles and species and uses labeled keyboard controls', async () => {
    const h = await start();
    for (const control of h.routeNativeElement!.querySelectorAll<
      HTMLInputElement | HTMLSelectElement
    >('input, select')) {
      expect(h.routeNativeElement!.querySelector('label[for="' + control.id + '"]')).toBeTruthy();
      expect(control.tabIndex).toBe(0);
    }
    h.routeNativeElement!.querySelector<HTMLAnchorElement>(
      'app-community-sighting-card a[href="/observadores/demo-horizonte"]',
    )!.click();
    await settle(h);
    expect(h.routeNativeElement!.querySelector('h1')?.textContent).toBe('Horizonte Austral');
    await h.navigateByUrl('/comunidad/avistamientos');
    await settle(h);
    h.routeNativeElement!.querySelector<HTMLAnchorElement>(
      'app-community-sighting-card a[href="/aves/chucao"]',
    )!.click();
    await settle(h);
    expect(h.routeNativeElement!.querySelector('h1')?.textContent).toBe('Chucao');
  });
  it('shows empty privacy-safe results when all observers are private', async () => {
    observers.next(
      MOCK_OBSERVERS.map((observer) => ({ ...observer, profileVisibility: 'private' })),
    );
    const h = await start();
    expect(h.routeNativeElement!.textContent).toContain('Aún no hay avistamientos públicos');
    expect(h.routeNativeElement!.querySelector('.pagination')).toBeNull();
    expect(h.routeNativeElement!.textContent).not.toContain('Reserva del Sur');
  });
  it('handles source errors without rendering stale or private records', async () => {
    TestBed.overrideProvider(CommunitySource, {
      useValue: { observers: () => throwError(() => new Error('unavailable')) },
    });
    const h = await start();
    expect(h.routeNativeElement!.textContent).toContain('No pudimos consultar');
    expect(h.routeNativeElement!.querySelector('app-community-sighting-card')).toBeNull();
  });
});
