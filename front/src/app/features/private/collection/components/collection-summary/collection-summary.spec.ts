import { TestBed } from '@angular/core/testing';
import { CollectionSummary } from './collection-summary';

describe('CollectionSummary accordion', () => {
  const storageKey = 'birdex.collection-summary.expanded.v1';

  beforeEach(() => {
    localStorage.removeItem(storageKey);
    TestBed.configureTestingModule({ imports: [CollectionSummary] });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.removeItem(storageKey);
  });

  async function createSummary(minimal = true) {
    const fixture = TestBed.createComponent(CollectionSummary);
    fixture.componentRef.setInput('progress', {
      discovered: 3,
      pending: 9,
      total: 12,
      percentage: 25,
    });
    fixture.componentRef.setInput('collapsible', true);
    if (minimal) {
      fixture.componentRef.setInput('kpiOnly', true);
      fixture.componentRef.setInput('storageKey', storageKey);
    }
    await fixture.whenStable();
    return fixture;
  }

  it('starts collapsed with only its title and chevron, and expands to exactly three KPIs', async () => {
    const fixture = await createSummary();
    const root: HTMLElement = fixture.nativeElement;
    const button = root.querySelector<HTMLButtonElement>('button')!;
    const content = root.querySelector<HTMLElement>(`#${button.getAttribute('aria-controls')}`)!;

    expect(button.type).toBe('button');
    expect(button.disabled).toBe(false);
    expect(button.tabIndex).toBe(0);
    expect(root.querySelector('.summary-heading h2')?.textContent).toBe('Tu progreso en Chile');
    expect(button.getAttribute('aria-label')).toBe('Expandir Tu progreso en Chile');
    expect(button.querySelector('app-icon svg')).not.toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('.toggle-chevron')?.getAttribute('aria-hidden')).toBe('true');
    expect(content.hidden).toBe(true);

    button.click();
    await fixture.whenStable();

    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('Contraer Tu progreso en Chile');
    expect(content.hidden).toBe(false);
    expect(root.querySelector('.toggle-chevron.expanded')).not.toBeNull();
    expect(Array.from(content.querySelectorAll('dt'), (label) => label.textContent)).toEqual([
      'Descubiertas',
      'Pendientes',
      'Progreso',
    ]);
    expect(
      Array.from(content.querySelectorAll('dd'), (value) => value.textContent?.trim()),
    ).toEqual(['3', '9', '25 %']);
    expect(root.querySelector('app-collection-progress, progress, p')).toBeNull();
  });

  it('remembers both expanded and collapsed states when recreated', async () => {
    let fixture = await createSummary();
    fixture.nativeElement.querySelector('button').click();
    await fixture.whenStable();
    expect(localStorage.getItem(storageKey)).toBe('true');
    fixture.destroy();

    fixture = await createSummary();
    expect(fixture.nativeElement.querySelector('button').getAttribute('aria-expanded')).toBe(
      'true',
    );
    fixture.nativeElement.querySelector('button').click();
    await fixture.whenStable();
    expect(localStorage.getItem(storageKey)).toBe('false');
    fixture.destroy();

    fixture = await createSummary();
    expect(fixture.nativeElement.querySelector('button').getAttribute('aria-expanded')).toBe(
      'false',
    );
  });

  it('falls back to collapsed for an invalid stored value', async () => {
    localStorage.setItem(storageKey, 'invalid');
    const fixture = await createSummary();
    expect(fixture.nativeElement.querySelector('button').getAttribute('aria-expanded')).toBe(
      'false',
    );
  });

  it('remains usable when browser storage cannot be read or written', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Blocked');
    });
    const fixture = await createSummary();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    button.click();
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    button.click();
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('preserves the existing expanded summary for other consumers', async () => {
    const fixture = await createSummary(false);
    expect(fixture.nativeElement.querySelector('button').getAttribute('aria-expanded')).toBe(
      'true',
    );
    expect(fixture.nativeElement.querySelector('app-collection-progress')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.summary-copy p')).not.toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });
});
