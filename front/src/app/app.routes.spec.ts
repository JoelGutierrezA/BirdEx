import { signal } from '@angular/core';
import { SESSION_ACCESS } from './shared/session/demo-session.service';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { provideHttpClient } from '@angular/common/http';

describe('BirdEx navigation and catalog interaction', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: SESSION_ACCESS, useValue: { isActive: signal(true), end: () => undefined } },
        provideHttpClient(),
      ],
    });
  });

  it('offers a single registration action from Home without duplicated quick links', async () => {
    const harness = await RouterTestingHarness.create('/home');
    const home = harness.routeNativeElement!.querySelector('app-home-page')!;
    expect(home.querySelectorAll('.quick-card')).toHaveLength(0);
    for (const path of ['/mapa', '/aves', '/mi-birdex'])
      expect(home.querySelector('a[href="' + path + '"]')).toBeNull();
    const register = home.querySelector<HTMLAnchorElement>(
      '.home-heading a[href="/avistamientos/nuevo"]',
    )!;
    expect(register).toBeTruthy();
    register.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/avistamientos/nuevo');
  });

  it('navigates from Home community cards to the public observer and bird pages', async () => {
    const harness = await RouterTestingHarness.create('/home');
    await harness.fixture.whenStable();
    harness.detectChanges();
    harness
      .routeNativeElement!.querySelector<HTMLAnchorElement>(
        'app-community-sighting-row a[href="/observadores/demo-horizonte"]',
      )!
      .click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/observadores/demo-horizonte');
    expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toBe('Horizonte Austral');
    await harness.navigateByUrl('/home');
    await harness.fixture.whenStable();
    harness.detectChanges();
    harness
      .routeNativeElement!.querySelector<HTMLAnchorElement>(
        'app-community-sighting-row a[href="/aves/condor-andino"]',
      )!
      .click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/aves/condor-andino');
    expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toBe('Cóndor andino');
  });

  it('preserves all combined filters through a species visit and clears them from the filter controls', async () => {
    const harness = await RouterTestingHarness.create(
      '/aves?q=colores&region=CL-RM&habitat=humedales&family=Tyrannidae',
    );
    const element = harness.routeNativeElement!;
    expect(element.querySelectorAll('app-bird-card')).toHaveLength(1);
    expect(element.querySelector('app-bird-card h3')?.textContent).toBe('Siete colores');
    expect(element.querySelector<HTMLInputElement>('#bird-search')?.value).toBe('colores');
    expect(element.querySelector<HTMLSelectElement>('#region-filter')?.value).toBe('CL-RM');
    expect(element.querySelector<HTMLSelectElement>('#habitat-filter')?.value).toBe('humedales');
    expect(element.querySelector<HTMLSelectElement>('#family-filter')?.value).toBe('Tyrannidae');
    element.querySelector<HTMLAnchorElement>('.card-link')!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('.back-link')!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    const restored = harness.routeNativeElement!;
    expect(restored.querySelector<HTMLInputElement>('#bird-search')?.value).toBe('colores');
    expect(restored.querySelector<HTMLSelectElement>('#region-filter')?.value).toBe('CL-RM');
    expect(restored.querySelector<HTMLSelectElement>('#habitat-filter')?.value).toBe('humedales');
    expect(restored.querySelector<HTMLSelectElement>('#family-filter')?.value).toBe('Tyrannidae');
    expect(
      restored.querySelector('.results-heading')?.textContent?.replace(/\s+/g, ' ').trim(),
    ).toBe('1 especie');
    restored.querySelector<HTMLButtonElement>('app-catalog-filters button')!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/aves');
    expect(harness.routeNativeElement!.querySelectorAll('app-bird-card')).toHaveLength(12);
    expect(
      harness
        .routeNativeElement!.querySelector('.results-heading')
        ?.textContent?.replace(/\s+/g, ' ')
        .trim(),
    ).toBe('12 especies');
  });

  it('searches, navigates to a species and returns with its search preserved', async () => {
    const harness = await RouterTestingHarness.create('/aves');
    expect(harness.routeNativeElement!.querySelectorAll('app-bird-card')).toHaveLength(12);
    expect(
      harness.routeNativeElement!.querySelectorAll('app-bird-card img[loading="eager"]'),
    ).toHaveLength(3);
    expect(
      harness.routeNativeElement!.querySelectorAll('app-bird-card img[loading="lazy"]'),
    ).toHaveLength(9);
    const input = harness.routeNativeElement!.querySelector<HTMLInputElement>('#bird-search')!;
    input.value = 'condor';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelectorAll('app-bird-card')).toHaveLength(1);
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('.card-link')!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toContain('/aves/condor-andino');
    expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toBe('Cóndor andino');
    expect(harness.routeNativeElement!.textContent).toContain('Mis avistamientos');
    expect(
      harness.routeNativeElement!.querySelector('a[href^="/avistamientos/nuevo"]'),
    ).toBeTruthy();
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('.back-link')!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toContain('q=condor');
    expect(harness.routeNativeElement!.querySelectorAll('app-bird-card')).toHaveLength(1);
  });

  it('combines filters changed through the UI and clears the empty state', async () => {
    const harness = await RouterTestingHarness.create('/aves');
    for (const [id, value] of [
      ['region-filter', 'CL-RM'],
      ['habitat-filter', 'humedales'],
      ['family-filter', 'Tyrannidae'],
    ]) {
      const select = harness.routeNativeElement!.querySelector<HTMLSelectElement>('#' + id)!;
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      await harness.fixture.whenStable();
      harness.detectChanges();
    }
    expect(harness.routeNativeElement!.querySelectorAll('app-bird-card')).toHaveLength(1);
    expect(harness.routeNativeElement!.querySelector('app-bird-card h3')?.textContent).toBe(
      'Siete colores',
    );
    const input = harness.routeNativeElement!.querySelector<HTMLInputElement>('#bird-search')!;
    input.value = 'inexistente';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelectorAll('app-bird-card')).toHaveLength(0);
    expect(harness.routeNativeElement!.textContent).toContain(
      'No encontramos aves con esos filtros',
    );
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('.empty-state button')!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelectorAll('app-bird-card')).toHaveLength(12);
    expect(TestBed.inject(Router).url).toBe('/aves');
  });

  it('updates the species when the route ID changes and handles an unknown ID', async () => {
    const harness = await RouterTestingHarness.create('/aves/chucao');
    expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toBe('Chucao');
    await harness.navigateByUrl('/aves/chincol');
    expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toBe('Chincol');
    await harness.navigateByUrl('/aves/no-existe');
    expect(
      harness.routeNativeElement!.querySelector('[data-testid="species-not-found"]'),
    ).toBeTruthy();
  });

  it('opens the personal album at the existing Mi BirdEx route', async () => {
    const harness = await RouterTestingHarness.create('/mi-birdex');
    expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toBe('Mi BirdEx');
    expect(
      harness.routeNativeElement!.querySelector(
        'app-collection-bird-card, app-bird-card, .album-grid',
      ),
    ).toBeNull();
    expect(
      harness.routeNativeElement!.querySelector('.country-grid app-collection-card'),
    ).not.toBeNull();
    expect(
      harness.routeNativeElement!.querySelectorAll('.region-collections app-collection-card'),
    ).toHaveLength(16);
    expect(
      harness.routeNativeElement!.querySelectorAll(
        '#collection-select optgroup[label="Regiones de Chile"] option',
      ),
    ).toHaveLength(16);
    expect(harness.routeNativeElement!.querySelector('app-collection-summary')).not.toBeNull();
  });

  it('opens geographic exploration at the existing map route', async () => {
    const harness = await RouterTestingHarness.create('/mapa');
    expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toBe('Explorar mapa');
    expect(harness.routeNativeElement!.querySelector('#location-query')).toBeTruthy();
    expect(harness.routeNativeElement!.querySelectorAll('.map-bird-link')).toHaveLength(12);
    expect(harness.routeNativeElement!.querySelector('app-map-canvas')).toBeTruthy();
  });

  it('handles an unknown page', async () => {
    const harness = await RouterTestingHarness.create('/ruta-inexistente');
    expect(harness.routeNativeElement!.textContent).toContain('404');
    expect(harness.routeNativeElement!.querySelector('a[href="/aves"]')).toBeTruthy();
  });
});
