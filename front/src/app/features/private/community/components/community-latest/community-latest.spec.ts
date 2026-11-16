import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { BIRDS } from '../../../../../shared/catalog/data/birds.mock';
import { MOCK_OBSERVERS } from '../../data/observers.mock';
import { CommunityFeed, CommunityFeedSighting } from '../../models/community';
import { CommunityService, projectProfile } from '../../services/community.service';
import { CommunityLatest } from './community-latest';

describe('Latest community cards and states', () => {
  let feed: Subject<CommunityFeed>;
  const profile = projectProfile(MOCK_OBSERVERS[0], BIRDS);
  if (profile.state !== 'public') throw new Error('Expected public fixture');
  const sighting: CommunityFeedSighting = {
    ...profile.sightings[0],
    observer: { id: profile.id, name: profile.name, initials: profile.initials },
  };
  beforeEach(() => {
    feed = new Subject<CommunityFeed>();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: CommunityService, useValue: { latestSightings: () => feed } },
      ],
    });
  });
  it('distinguishes loading, empty and unavailable community without inventing encounters', async () => {
    const fixture = TestBed.createComponent(CommunityLatest);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[role="status"]').textContent).toContain(
      'Cargando',
    );
    feed.next({ state: 'ready', sightings: [] });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.empty-community').textContent).toContain(
      'Todavía no hay',
    );
    expect(fixture.nativeElement.querySelectorAll('app-community-sighting-card')).toHaveLength(0);
    feed.next({ state: 'unavailable' });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[role="status"]').textContent).toContain(
      'No pudimos consultar',
    );
    expect(fixture.nativeElement.querySelector('.empty-community')).toBeNull();
  });
  it('uses an attributed species photo fallback and shows only safe public location and links', async () => {
    const fixture = TestBed.createComponent(CommunityLatest);
    await fixture.whenStable();
    feed.next({ state: 'ready', sightings: [{ ...sighting, referencePhoto: null }] });
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('app-bird-image img')?.getAttribute('src')).toBe(
      sighting.bird.photo!.src,
    );
    expect(element.querySelector('a[href="/aves/chucao"]')?.textContent).toBe('Chucao');
    expect(element.querySelector('a[href="/observadores/demo-brisa"]')?.textContent).toBe(
      'Brisa del Bosque',
    );
    expect(element.querySelector('time')?.dateTime).toBe(sighting.observedOn);
    expect(element.querySelector('app-photo-credit a')?.textContent?.trim()).toBe(
      sighting.bird.photo!.author,
    );
    expect(element.textContent).toContain('Ubicación pública oculta');
    expect(element.textContent).toContain('Avistamiento de demostración');
    expect(element.textContent).toContain('Fotografía de referencia');
    for (const link of element.querySelectorAll<HTMLAnchorElement>('a')) {
      expect(link.textContent?.trim()).toBeTruthy();
      expect(link.tabIndex).toBe(0);
    }
  });
  it('handles missing photos and approximate coordinates without personal fields', async () => {
    const fixture = TestBed.createComponent(CommunityLatest);
    await fixture.whenStable();
    feed.next({
      state: 'ready',
      sightings: [
        {
          ...sighting,
          referencePhoto: null,
          bird: { ...sighting.bird, photo: null },
          location: {
            latitude: -33.45,
            longitude: -70.65,
            precisionDegrees: 0.1,
            approximate: true,
          },
        },
      ],
    });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Sin fotografía disponible');
    expect(fixture.nativeElement.querySelector('app-bird-image .placeholder')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('-33.45, -70.65');
    expect(fixture.nativeElement.textContent).not.toContain('-33.45678');
  });
  it('keeps the future explorer disabled with a clear label until explicitly enabled', async () => {
    const fixture = TestBed.createComponent(CommunityLatest);
    await fixture.whenStable();
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-describedby')).toBe('explorer-coming-soon');
    expect(fixture.nativeElement.querySelector('#explorer-coming-soon').textContent).toBe(
      'Próximamente',
    );
    expect(fixture.nativeElement.querySelector('a[href="/comunidad/avistamientos"]')).toBeNull();
    fixture.componentRef.setInput('explorerAvailable', true);
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelector('a[href="/comunidad/avistamientos"]')?.textContent,
    ).toBe('Ver todos los avistamientos');
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });
});
