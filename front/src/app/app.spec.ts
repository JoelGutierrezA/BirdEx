import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { Router, provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { provideHttpClient } from '@angular/common/http';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideHttpClient()],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the application navigation', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector<HTMLImageElement>('.wordmark img')?.alt).toBe('BirdEx');
    expect(compiled.querySelector('nav[aria-label="Navegación principal"]')).toBeTruthy();
    expect(compiled.querySelector('main#contenido')).toBeTruthy();
  });

  it('opens and closes the navigation disclosure with its button', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const toggle = element.querySelector<HTMLButtonElement>('.menu-toggle')!;
    const navigation = element.querySelector<HTMLElement>('#primary-navigation')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-controls')).toBe(navigation.id);

    toggle.click();
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('aria-label')).toContain('Cerrar');
    expect(navigation.classList.contains('is-open')).toBe(true);

    toggle.click();
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(navigation.classList.contains('is-open')).toBe(false);
  });

  it('closes with Escape and restores focus to the navigation button', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const toggle = element.querySelector<HTMLButtonElement>('.menu-toggle')!;
    // jsdom no evalúa el breakpoint móvil; mostrar el botón para probar foco real.
    toggle.style.display = 'inline-flex';
    toggle.click();
    await fixture.whenStable();
    const link = element.querySelector<HTMLAnchorElement>('#primary-navigation a')!;
    link.focus();
    link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle);
  });

  it('closes when selecting a link, including the current page', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const toggle = element.querySelector<HTMLButtonElement>('.menu-toggle')!;
    toggle.style.display = 'inline-flex';
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/aves');
    await fixture.whenStable();
    toggle.click();
    await fixture.whenStable();
    element.querySelector<HTMLAnchorElement>('#primary-navigation a[href="/aves"]')!.click();
    await fixture.whenStable();
    expect(router.url).toBe('/aves');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle);
  });

  it('closes on outside interactions, route changes and viewport resizing', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const toggle = element.querySelector<HTMLButtonElement>('.menu-toggle')!;
    const main = element.querySelector<HTMLElement>('main')!;
    const closeActions = [
      () => main.click(),
      () => main.focus(),
      () => TestBed.inject(Router).navigateByUrl('/mapa'),
      () => window.dispatchEvent(new Event('resize')),
    ];
    for (const close of closeActions) {
      toggle.click();
      await fixture.whenStable();
      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      await close();
      await fixture.whenStable();
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
    }
  });
});
