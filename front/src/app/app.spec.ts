import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { DemoSessionService } from './shared/session/demo-session.service';

describe('BirdEx public and internal layouts', () => {
  let active: ReturnType<typeof signal<boolean>>;
  beforeEach(() => {
    active = signal(false);
    TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        {
          provide: DemoSessionService,
          useValue: {
            isActive: active.asReadonly(),
            storageAvailable: signal(true),
            start: () => active.set(true),
            end: () => active.set(false),
          },
        },
      ],
    });
  });
  it('creates the application outlet', () => {
    expect(TestBed.createComponent(App).componentInstance).toBeTruthy();
  });
  it('shows public access without internal navigation or enabled credential fields', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/login');
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('app-internal-layout')).toBeNull();
    expect(element.querySelector<HTMLImageElement>('.brand-logo')?.alt).toBe('BirdEx');
    expect(element.querySelectorAll('input[type="email"], input[type="password"]')).toHaveLength(0);
    expect(element.textContent).toContain('Entrar a BirdEx');
  });
  it('enters the demo and offers five sections in each navigation presentation', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/login');
    await fixture.whenStable();
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(router.url).toBe('/home'));
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelectorAll('nav[aria-label="Navegación lateral"] a'),
    ).toHaveLength(5);
    expect(
      fixture.nativeElement.querySelectorAll('nav[aria-label="Navegación inferior"] a'),
    ).toHaveLength(5);
    const destinations = (name: string) =>
      Array.from(
        fixture.nativeElement.querySelectorAll(
          `nav[aria-label="${name}"] a`,
        ) as NodeListOf<HTMLAnchorElement>,
        (link) => link.getAttribute('href'),
      );
    expect(destinations('Navegación inferior')).toEqual([
      '/mapa',
      '/aves',
      '/home',
      '/mi-birdex',
      '/perfil',
    ]);
    expect(destinations('Navegación lateral')).toEqual([
      '/home',
      '/mi-birdex',
      '/perfil',
      '/mapa',
      '/aves',
    ]);
    expect(fixture.nativeElement.querySelector('main#contenido')).toBeTruthy();
  });
  it('keeps active section indicators for catalog details and contextual sightings routes', async () => {
    active.set(true);
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    for (const [path, section] of [
      ['/home', '/home'],
      ['/mi-birdex', '/mi-birdex'],
      ['/perfil', '/perfil'],
      ['/mapa', '/mapa'],
      ['/aves/chucao', '/aves'],
      ['/mis-avistamientos', '/mi-birdex'],
    ]) {
      await router.navigateByUrl(path);
      await fixture.whenStable();
      const link = fixture.nativeElement.querySelector(
        'nav[aria-label="Navegación lateral"] a[aria-current="page"]',
      );
      expect(link?.getAttribute('href')).toBe(section);
      const mobile = fixture.nativeElement.querySelector('nav[aria-label="Navegación inferior"]');
      expect(mobile.querySelector('a[aria-current="page"]')?.getAttribute('href')).toBe(section);
      expect(mobile.querySelector('a.home-action')?.getAttribute('href')).toBe('/home');
      expect(mobile.querySelector('a.home-action span')?.textContent).toBe('Home');
    }
  });
  it('leaves through the sidebar and returns to login', async () => {
    active.set(true);
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/home');
    await fixture.whenStable();
    fixture.nativeElement.querySelector('.logout-button').click();
    await vi.waitFor(() => expect(router.url).toBe('/login'));
    await fixture.whenStable();
    expect(active()).toBe(false);
    expect(fixture.nativeElement.querySelector('app-internal-layout')).toBeNull();
  });
  it('opens settings from profile and sidebar while keeping only Profile active on the mobile bar', async () => {
    active.set(true);
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/perfil');
    await fixture.whenStable();
    fixture.nativeElement.querySelector('app-profile-page .settings-option').click();
    await vi.waitFor(() => expect(router.url).toBe('/configuracion'));
    await fixture.whenStable();
    expect(
      fixture.nativeElement
        .querySelector('app-sidebar .settings-link')
        .getAttribute('aria-current'),
    ).toBe('page');
    expect(
      fixture.nativeElement.querySelectorAll(
        'nav[aria-label="Navegación lateral"] a[aria-current]',
      ),
    ).toHaveLength(0);
    const mobile = fixture.nativeElement.querySelector('nav[aria-label="Navegación inferior"]');
    expect(mobile.querySelectorAll('a')).toHaveLength(5);
    expect(mobile.querySelector('a[aria-current="page"]').getAttribute('href')).toBe('/perfil');
    expect(mobile.querySelector('a.home-action').getAttribute('href')).toBe('/home');
    expect(
      fixture.nativeElement.querySelector('app-internal-header .section-name').textContent,
    ).toBe('Configuración');
    await router.navigateByUrl('/home');
    fixture.nativeElement.querySelector('app-sidebar .settings-link').click();
    await vi.waitFor(() => expect(router.url).toBe('/configuracion'));
  });
  it.each([
    ['/login', 'login-content'],
    ['/perfil', 'contenido'],
  ])('moves keyboard focus to content without navigating from %s', async (path, id) => {
    active.set(path !== '/login');
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl(path);
    await fixture.whenStable();
    const content = fixture.nativeElement.querySelector('#' + id) as HTMLElement;
    content.scrollIntoView = vi.fn();
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    fixture.nativeElement.querySelector('.skip-link').dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(content);
    expect(content.scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
    expect(router.url).toBe(path);
  });
});
