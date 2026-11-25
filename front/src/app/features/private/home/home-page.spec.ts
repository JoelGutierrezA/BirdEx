import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { routes } from '../../../app.routes';
import { SESSION_ACCESS } from '../../../shared/session/demo-session.service';
import { COLLECTION_STORAGE } from '../collection/services/collection.service';
import { PersonalSighting } from '../sightings/models/sighting';
import { SIGHTING_REPOSITORY, SightingsService } from '../sightings/services/sightings.service';
import { ProfilePage } from '../profile/profile-page';
import { HomePage } from './home-page';

describe('Personal Home and demo profile', () => {
  const summaryStorageKey = 'birdex.home-summary.expanded.v1';
  let records: PersonalSighting[];
  beforeEach(() => {
    localStorage.removeItem(summaryStorageKey);
    records = [];
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        { provide: SESSION_ACCESS, useValue: { isActive: signal(true), end: () => undefined } },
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
                      name: 'Mis favoritas',
                      description: 'Lista local',
                      birdIds: ['chucao', 'chincol'],
                    },
                  ],
                },
              }),
            save: () => of(true),
          },
        },
        {
          provide: SIGHTING_REPOSITORY,
          useValue: {
            load: async () => ({ sightings: records, issue: null, cleanupPending: false }),
            getPhoto: async () => undefined,
          },
        },
      ],
    });
  });
  afterEach(() => localStorage.removeItem(summaryStorageKey));
  function record(id: string, birdId: string, observedOn: string): PersonalSighting {
    return {
      id,
      birdId,
      observedOn,
      comments: '',
      location: null,
      photoId: null,
      revision: 1,
      visibility: 'private',
    };
  }
  it('uses service counts and observation dates for its summary and three recent encounters', async () => {
    records = [
      record('one', 'chucao', '2020-01-01'),
      record('two', 'condor-andino', '2020-03-01'),
      record('three', 'chucao', '2020-02-01'),
      record('four', 'chincol', '2020-04-01'),
    ];
    await TestBed.inject(SightingsService).ready;
    const fixture = TestBed.createComponent(HomePage);
    await fixture.whenStable();
    const summary: HTMLElement = fixture.nativeElement.querySelector('app-collection-summary');
    summary.querySelector<HTMLButtonElement>('.summary-icon-toggle')!.click();
    await fixture.whenStable();
    expect(summary.querySelector<HTMLElement>('.summary-progress')!.hidden).toBe(false);
    expect(Array.from(summary.querySelectorAll('dt'), (label) => label.textContent)).toEqual([
      'Descubiertas',
      'Pendientes',
      'Progreso',
      'Avistamientos',
    ]);
    expect(summary.querySelector('p, progress, app-collection-progress')).toBeNull();
    expect(
      fixture.nativeElement.querySelector('[data-testid="discovered-total"]').textContent,
    ).toBe('3');
    expect(fixture.nativeElement.querySelector('[data-testid="pending-total"]').textContent).toBe(
      '9',
    );
    expect(
      fixture.nativeElement.querySelector('[data-testid="overall-percentage"]').textContent.trim(),
    ).toBe('25 %');
    expect(fixture.nativeElement.querySelector('[data-testid="sightings-total"]').textContent).toBe(
      '4',
    );
    expect(fixture.nativeElement.querySelectorAll('app-sighting-card')).toHaveLength(3);
    expect(fixture.nativeElement.querySelector('app-sighting-card h2').textContent).toContain(
      'Chincol',
    );
  });
  it('starts with only the title and accessible toggle and remembers both accordion states', async () => {
    await TestBed.inject(SightingsService).ready;
    let fixture = TestBed.createComponent(HomePage);
    await fixture.whenStable();
    let summary: HTMLElement = fixture.nativeElement.querySelector('app-collection-summary');
    let button = summary.querySelector<HTMLButtonElement>('.summary-icon-toggle')!;
    const content = summary.querySelector<HTMLElement>(`#${button.getAttribute('aria-controls')}`)!;

    expect(summary.querySelector('h2')?.textContent).toBe('Tu progreso en Chile');
    expect(button.type).toBe('button');
    expect(button.tabIndex).toBe(0);
    expect(button.getAttribute('aria-label')).toBe('Expandir Tu progreso en Chile');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(content.hidden).toBe(true);
    expect(summary.querySelector('p, progress, app-collection-progress')).toBeNull();

    button.click();
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(content.hidden).toBe(false);
    expect(localStorage.getItem(summaryStorageKey)).toBe('true');
    fixture.destroy();

    fixture = TestBed.createComponent(HomePage);
    await fixture.whenStable();
    summary = fixture.nativeElement.querySelector('app-collection-summary');
    button = summary.querySelector<HTMLButtonElement>('.summary-icon-toggle')!;
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(summary.querySelectorAll('dd')).toHaveLength(4);
    button.click();
    await fixture.whenStable();
    expect(localStorage.getItem(summaryStorageKey)).toBe('false');
    fixture.destroy();

    fixture = TestBed.createComponent(HomePage);
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelector('.summary-icon-toggle').getAttribute('aria-expanded'),
    ).toBe('false');
    expect(fixture.nativeElement.querySelector('.summary-progress').hidden).toBe(true);
  });
  it('shows an honest empty recent activity state and a single registration action', async () => {
    await TestBed.inject(SightingsService).ready;
    const fixture = TestBed.createComponent(HomePage);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('app-sighting-card')).toHaveLength(0);
    expect(fixture.nativeElement.querySelector('.empty-state').textContent).toContain(
      'Aún no tienes avistamientos',
    );
    expect(fixture.nativeElement.querySelectorAll('.quick-card')).toHaveLength(0);
    expect(fixture.nativeElement.querySelectorAll('a[href="/avistamientos/nuevo"]')).toHaveLength(
      1,
    );
    expect(fixture.nativeElement.querySelector('.register-highlight')).toBeNull();
    const register = fixture.nativeElement.querySelector(
      '.home-heading .register-button',
    ) as HTMLAnchorElement;
    expect(register.textContent?.trim()).toBe('Registrar avistamiento');
    expect(register.querySelector('img')?.getAttribute('src')).toBe(
      'assets/Iconos/Icono%20Avistamiento.png',
    );
    expect(register.querySelector('app-icon')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Cada avistamiento cuenta');
    expect(fixture.nativeElement.textContent).not.toContain('Tu próximo encuentro');
    expect(fixture.nativeElement.querySelectorAll('app-community-sighting-row')).toHaveLength(5);
    const sections = fixture.nativeElement.querySelectorAll(
      '.home-heading, app-community-latest, .recent-activity',
    );
    expect(Array.from(sections as NodeListOf<HTMLElement>, (node) => node.tagName)).toEqual([
      'HEADER',
      'APP-COMMUNITY-LATEST',
      'SECTION',
    ]);
    expect(
      fixture.nativeElement.querySelector('.community-latest button.all-sightings'),
    ).toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/comunidad/avistamientos"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="sightings-total"]').textContent).toBe(
      '0',
    );
  });
  it('keeps zero personal progress honest while displaying independent demo community data', async () => {
    TestBed.overrideProvider(COLLECTION_STORAGE, {
      useValue: {
        load: () =>
          of({ issue: null, state: { version: 1, discoveredBirdIds: [], collections: [] } }),
        save: () => of(true),
      },
    });
    await TestBed.inject(SightingsService).ready;
    const fixture = TestBed.createComponent(HomePage);
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelector('[data-testid="discovered-total"]').textContent.trim(),
    ).toBe('0');
    expect(
      fixture.nativeElement.querySelector('[data-testid="overall-percentage"]').textContent.trim(),
    ).toBe('0 %');
    expect(
      fixture.nativeElement.querySelector('[data-testid="sightings-total"]').textContent.trim(),
    ).toBe('0');
    expect(fixture.nativeElement.querySelectorAll('app-sighting-card')).toHaveLength(0);
    expect(fixture.nativeElement.querySelectorAll('app-community-sighting-row')).toHaveLength(5);
  });

  it('shows the fixed local profile, actual counts and personal lists without inventing a joining date', async () => {
    records = [record('one', 'chucao', '2020-01-01')];
    await TestBed.inject(SightingsService).ready;
    const fixture = TestBed.createComponent(ProfilePage);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('h1').textContent).toBe('Explorador BirdEx');
    expect(
      fixture.nativeElement.querySelector('[data-testid="profile-discovered"]').textContent,
    ).toBe('2');
    expect(
      fixture.nativeElement.querySelector('[data-testid="profile-sightings"]').textContent,
    ).toBe('1');
    expect(
      fixture.nativeElement.querySelector('[data-testid="profile-collections"]').textContent,
    ).toBe('1');
    expect(fixture.nativeElement.querySelector('.profile-list h3').textContent).toBe(
      'Mis favoritas',
    );
    expect(fixture.nativeElement.querySelector('.profile-list').getAttribute('href')).toContain(
      'collection=custom:legacy',
    );
    expect(fixture.nativeElement.querySelector('time')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('input')).toHaveLength(0);
  });
});
