import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { BIRDS } from '../../../../../shared/catalog/data/birds.mock';
import { MOCK_OBSERVERS } from '../../data/observers.mock';
import { CommunityFeed, CommunityFeedSighting } from '../../models/community';
import { CommunityService, projectProfile } from '../../services/community.service';
import { MapCanvas } from '../../../map/components/map-canvas/map-canvas';
import { CommunityLatest } from './community-latest';

describe('Latest community interactive list and details', () => {
  let feed: Subject<CommunityFeed>;
  const profile = projectProfile(MOCK_OBSERVERS[0], BIRDS);
  if (profile.state !== 'public') throw new Error('Expected public fixture');
  const records: CommunityFeedSighting[] = profile.sightings.map((record) => ({
    ...record,
    observer: { id: profile.id, name: profile.name, initials: profile.initials },
  }));
  beforeEach(() => {
    feed = new Subject<CommunityFeed>();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: CommunityService, useValue: { latestSightings: () => feed } },
      ],
    });
  });
  async function create() {
    const fixture = TestBed.createComponent(CommunityLatest);
    await fixture.whenStable();
    return fixture;
  }
  it('distinguishes loading, empty and unavailable community without inventing encounters', async () => {
    const fixture = await create();
    expect(fixture.nativeElement.querySelector('[role="status"]').textContent).toContain(
      'Cargando',
    );
    feed.next({ state: 'ready', sightings: [] });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.empty-community').textContent).toContain(
      'Todavía no hay',
    );
    expect(fixture.nativeElement.querySelectorAll('app-community-sighting-row')).toHaveLength(0);
    feed.next({ state: 'unavailable' });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[role="status"]').textContent).toContain(
      'No pudimos consultar',
    );
    expect(fixture.nativeElement.querySelector('app-public-sighting-map')).toBeNull();
  });
  it('shows compact public fields and opens all authorized details with attribution and working links', async () => {
    const fixture = await create();
    feed.next({ state: 'ready', sightings: [records[2]] });
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.thumbnail img')?.getAttribute('src')).toBe(
      records[2].bird.photo!.src,
    );
    expect(element.querySelector('a[href="/aves/chucao"]')?.textContent).toBe('Chucao');
    expect(element.querySelector('a[href="/observadores/demo-brisa"]')?.textContent).toBe(
      'Brisa del Bosque',
    );
    expect(element.querySelector('time')?.dateTime).toBe(records[2].observedOn);
    element.querySelector<HTMLButtonElement>('.detail-button')!.click();
    await fixture.whenStable();
    const dialog = element.querySelector('dialog')!;
    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain(records[2].bird.scientificName);
    expect(dialog.textContent).toContain(records[2].sharedComment!);
    expect(dialog.textContent).toContain(records[2].id);
    expect(dialog.textContent).toContain(records[2].observer.initials);
    expect(dialog.querySelector('app-photo-credit a')?.textContent?.trim()).toBe(
      records[2].bird.photo!.author,
    );
    expect(dialog.textContent).toContain('Fotografía de referencia');
    expect(dialog.querySelector('a[href="/aves/chucao"]')).toBeTruthy();
    expect(dialog.querySelector('a[href="/observadores/demo-brisa"]')).toBeTruthy();
    for (const secret of ['-33.45678', '-70.65432', 'photoId', 'Punto ficticio'])
      expect(dialog.textContent).not.toContain(secret);
  });
  it('selects the latest mappable record, updates the map and retains protected selection without a stale pin', async () => {
    const fixture = await create();
    feed.next({ state: 'ready', sightings: records });
    await fixture.whenStable();
    let canvas = fixture.debugElement.query(By.directive(MapCanvas)).componentInstance as MapCanvas;
    expect(canvas.selectedPoint()).toEqual([-70.65, -33.45]);
    expect(fixture.nativeElement.querySelector('article.selected time')?.dateTime).toBe(
      records[1].observedOn,
    );
    const buttons = fixture.nativeElement.querySelectorAll(
      '.select-row',
    ) as NodeListOf<HTMLButtonElement>;
    buttons[0].focus();
    expect(buttons[0].tabIndex).toBe(0);
    expect(document.activeElement).toBe(buttons[0]);
    buttons[0].click();
    await fixture.whenStable();
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
    expect(fixture.debugElement.query(By.directive(MapCanvas))).toBeNull();
    expect(fixture.nativeElement.querySelector('.map-side').textContent).toContain(
      'Ubicación protegida',
    );
    buttons[2].click();
    await fixture.whenStable();
    canvas = fixture.debugElement.query(By.directive(MapCanvas)).componentInstance as MapCanvas;
    expect(canvas.selectedPoint()).toEqual([-70.65, -33.45]);
  });
  it('keeps detail and navigation controls independent from selection and traps/restores modal focus', async () => {
    const fixture = await create();
    feed.next({ state: 'ready', sightings: records });
    await fixture.whenStable();
    const selected = fixture.nativeElement.querySelector('article.selected time').dateTime;
    const opener = fixture.nativeElement.querySelector('.detail-button') as HTMLButtonElement;
    opener.click();
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelector('.community-list article.selected time').dateTime,
    ).toBe(selected);
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    const close = dialog.querySelector('.close-button') as HTMLButtonElement;
    expect(document.activeElement).toBe(close);
    close.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }),
    );
    const controls = dialog.querySelectorAll('button,a[href]');
    expect(document.activeElement).toBe(controls[controls.length - 1]);
    dialog.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
    opener.click();
    await fixture.whenStable();
    (fixture.nativeElement.querySelector('.close-button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });
  it('supports missing photos and hides stale selected/detail data when authorized records disappear', async () => {
    const fixture = await create();
    feed.next({
      state: 'ready',
      sightings: [
        { ...records[0], referencePhoto: null, bird: { ...records[0].bird, photo: null } },
      ],
    });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.thumbnail .placeholder')).toBeTruthy();
    fixture.nativeElement.querySelector('.detail-button').click();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('dialog').textContent).toContain(
      'Sin fotografía disponible',
    );
    expect(fixture.nativeElement.querySelector('dialog').textContent).toContain(
      'Ubicación protegida',
    );
    feed.next({ state: 'ready', sightings: [] });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('dialog')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-public-sighting-map')).toBeNull();
  });
  it('preserves the contextual explorer link and the optional disabled fallback', async () => {
    const fixture = await create();
    const button = fixture.nativeElement.querySelector('button.all-sightings') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-describedby')).toBe('explorer-coming-soon');
    fixture.componentRef.setInput('explorerAvailable', true);
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelector('a[href="/comunidad/avistamientos"]')?.textContent,
    ).toBe('Ver todos los avistamientos');
    expect(fixture.nativeElement.querySelector('#explorer-coming-soon')).toBeNull();
  });
});
