import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../../../app.routes';
import { SESSION_ACCESS } from '../../../../../shared/session/demo-session.service';
import { DEFAULT_PREFERENCES } from '../../../settings/models/preferences';
import {
  PREFERENCES_STORAGE,
  PreferencesService,
} from '../../../settings/services/preferences.service';
import {
  SIGHTING_REPOSITORY,
  SightingsService,
} from '../../../sightings/services/sightings.service';
import { MOCK_OBSERVERS } from '../../data/observers.mock';

describe('Observer routes and public preview', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        { provide: SESSION_ACCESS, useValue: { isActive: signal(true), end: () => undefined } },
        {
          provide: PREFERENCES_STORAGE,
          useValue: {
            load: () => ({ preferences: DEFAULT_PREFERENCES, issue: null }),
            save: () => true,
          },
        },
        {
          provide: SIGHTING_REPOSITORY,
          useValue: {
            load: async () => ({
              sightings: MOCK_OBSERVERS[0].sightings,
              issue: null,
              cleanupPending: false,
            }),
          },
        },
      ],
    });
  });
  async function settle(harness: RouterTestingHarness) {
    await harness.fixture.whenStable();
    harness.detectChanges();
  }
  it('renders a public observer inside the internal layout and navigates to species', async () => {
    const harness = await RouterTestingHarness.create('/observadores/demo-brisa');
    await settle(harness);
    const element = harness.routeNativeElement!;
    expect(element.querySelector('h1')?.textContent).toBe('Brisa del Bosque');
    expect(element.querySelectorAll('.album-card')).toHaveLength(2);
    expect(element.querySelectorAll('.sighting-card')).toHaveLength(3);
    expect(Array.from(element.querySelectorAll('time'), (time) => time.dateTime)).toEqual([
      '2025-03-12',
      '2025-02-10',
      '2025-01-08',
    ]);
    expect(element.textContent).toContain('Ubicación pública oculta');
    expect(element.textContent).toContain('Fecha ficticia');
    expect(element.textContent).not.toContain('-33.45678');
    expect(element.querySelector('app-photo-credit a')).toBeTruthy();
    expect(element.querySelector('a[href="/aves/chucao"]')).toBeTruthy();
    expect(harness.fixture.nativeElement.querySelector('app-internal-layout')).toBeTruthy();
    element.querySelector<HTMLAnchorElement>('a[href="/aves/chucao"]')!.click();
    await settle(harness);
    expect(TestBed.inject(Router).url).toBe('/aves/chucao');
    expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toBe('Chucao');
  });
  it('clears public data when navigating to a private or missing profile', async () => {
    const harness = await RouterTestingHarness.create('/observadores/demo-brisa');
    await settle(harness);
    await harness.navigateByUrl('/observadores/demo-reserva');
    await settle(harness);
    const element = harness.routeNativeElement!;
    expect(element.querySelector('h1')?.textContent).toBe('Este perfil es privado');
    expect(element.querySelector('.public-stats')).toBeNull();
    expect(element.querySelector('.album-grid')).toBeNull();
    expect(element.querySelector('.sightings-grid')).toBeNull();
    expect(element.textContent).not.toContain('Descripción privada');
    expect(element.textContent).not.toContain('Reserva del Sur');
    await harness.navigateByUrl('/observadores/missing');
    await settle(harness);
    expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toBe(
      'Perfil no encontrado',
    );
  });
  it('presents empty albums, no-photo encounters and meaningful accessible links', async () => {
    const harness = await RouterTestingHarness.create('/observadores/demo-alba');
    await settle(harness);
    expect(harness.routeNativeElement!.textContent).toContain(
      'Todavía no hay especies compartidas',
    );
    expect(
      harness
        .routeNativeElement!.querySelector('[data-testid="public-species"]')
        ?.textContent?.trim(),
    ).toBe('0');
    await harness.navigateByUrl('/observadores/demo-horizonte');
    await settle(harness);
    expect(harness.routeNativeElement!.querySelectorAll('.no-photo')).toHaveLength(2);
    expect(harness.routeNativeElement!.querySelectorAll('.sighting-photo')).toHaveLength(0);
    for (const link of harness.routeNativeElement!.querySelectorAll<HTMLAnchorElement>(
      'app-observer-page a',
    )) {
      expect(link.textContent?.trim()).toBeTruthy();
      expect(link.tabIndex).toBe(0);
    }
    expect(
      harness.routeNativeElement!.querySelector('nav[aria-label="Perfiles ficticios de ejemplo"]'),
    ).toBeTruthy();
  });
  it('links personal profile to preview, respects privacy reactively and keeps mock profiles independent', async () => {
    const harness = await RouterTestingHarness.create('/perfil');
    await settle(harness);
    harness
      .routeNativeElement!.querySelector<HTMLAnchorElement>('a[href="/perfil/vista-publica"]')!
      .click();
    await settle(harness);
    expect(TestBed.inject(Router).url).toBe('/perfil/vista-publica');
    expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toBe(
      'Este perfil es privado',
    );
    const preferences = TestBed.inject(PreferencesService);
    preferences.setProfileVisibility('public');
    await settle(harness);
    expect(harness.routeNativeElement!.querySelectorAll('.sighting-card')).toHaveLength(3);
    expect(harness.routeNativeElement!.querySelectorAll('.sighting-photo')).toHaveLength(0);
    expect(harness.routeNativeElement!.querySelectorAll('.shared-comment')).toHaveLength(0);
    expect(harness.routeNativeElement!.textContent).toContain('Nada se publica');
    preferences.setProfileVisibility('private');
    await settle(harness);
    expect(harness.routeNativeElement!.querySelector('.public-stats')).toBeNull();
    expect(TestBed.inject(SightingsService).records()).toEqual(MOCK_OBSERVERS[0].sightings);
    await harness.navigateByUrl('/observadores/demo-brisa');
    await settle(harness);
    expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toBe('Brisa del Bosque');
  });
});
