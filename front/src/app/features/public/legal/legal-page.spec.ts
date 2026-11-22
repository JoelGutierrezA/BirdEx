import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../app.routes';
import { SESSION_ACCESS } from '../../../shared/session/demo-session.service';
import { RegistrationDraftService } from '../register/registration-draft.service';

describe('Legal documents and registration round trips', () => {
  let active: ReturnType<typeof signal<boolean>>;
  beforeEach(() => {
    active = signal(false);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: SESSION_ACCESS,
          useValue: { isActive: active, isAdmin: signal(false), end: () => undefined },
        },
      ],
    });
  });
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    vi.restoreAllMocks();
  });
  async function settle(h: RouterTestingHarness) {
    await h.fixture.whenStable();
    h.detectChanges();
  }
  async function fill(h: RouterTestingHarness, field: string, value: string) {
    const input = h.routeNativeElement!.querySelector<HTMLInputElement>('#register-' + field)!;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle(h);
  }
  it.each([
    ['/terminos-y-condiciones', 11, 'Términos y Condiciones de Uso de BirdEx', '1.0.0'],
    [
      '/politica-de-privacidad',
      15,
      'Política de Privacidad y Tratamiento de Datos Personales',
      '0.1',
    ],
  ] as const)(
    'opens %s publicly with numbered sections and one existing footer',
    async (path, count, title, version) => {
      const h = await RouterTestingHarness.create(path);
      await settle(h);
      const element = h.routeNativeElement!;
      expect(element.querySelector('h1')?.textContent).toBe(title);
      expect(element.querySelectorAll('main section')).toHaveLength(count);
      expect(element.querySelectorAll('main h2')).toHaveLength(count);
      expect(element.querySelector('h2')?.textContent).toMatch(/^1\./);
      expect(element.textContent).toContain(`Versión ${version}`);
      expect(element.textContent).toContain('Borrador pendiente de revisión legal');
      expect(element.textContent).toContain('JG Soluciones Digitales SpA');
      expect(element.querySelectorAll('app-brand-footer')).toHaveLength(1);
      expect(
        element.querySelector('app-internal-layout,app-sidebar,app-bottom-navigation'),
      ).toBeNull();
      expect(element.querySelectorAll('nav[aria-label="Documentación legal"] a')).toHaveLength(2);
      for (const link of element.querySelectorAll<HTMLAnchorElement>('main a')) {
        expect(link.textContent?.trim()).toBeTruthy();
        expect(link.tabIndex).toBe(0);
      }
      const main = element.querySelector<HTMLElement>('main')!;
      main.scrollIntoView = vi.fn();
      element.querySelector<HTMLAnchorElement>('.skip-link')!.click();
      expect(document.activeElement).toBe(main);
      TestBed.inject(HttpTestingController).expectNone(() => true);
      const login = element.querySelector<HTMLAnchorElement>('.legal-home-link');
      if (path === '/terminos-y-condiciones') {
        expect(login).toBeNull();
        expect(element.textContent).toContain('No aprobado ni publicado');
        expect(element.textContent).toContain('[DOMICILIO DEL OPERADOR POR CONFIRMAR]');
        expect(element.textContent).toContain('[CORREO DE CONTACTO POR DEFINIR]');
        expect(element.textContent).toContain(
          '[PENDIENTE: DEFINIR EDAD MÍNIMA Y CONDICIONES DE REGISTRO PARA MENORES]',
        );
        expect(element.textContent).not.toContain('[RAZÓN SOCIAL POR CONFIRMAR]');
      } else {
        expect(login!.querySelector('img')?.getAttribute('src')).toBe('assets/Icono%20BirdEx.png');
        login!.click();
        await settle(h);
        expect(TestBed.inject(Router).url).toBe('/login');
      }
    },
  );
  it('keeps legal documents public even with an active demo session', async () => {
    active.set(true);
    const h = await RouterTestingHarness.create('/politica-de-privacidad');
    await settle(h);
    expect(TestBed.inject(Router).url).toBe('/politica-de-privacidad');
    expect(h.routeNativeElement!.tagName.toLowerCase()).toBe('app-public-layout');
    await h.navigateByUrl('/home');
    await settle(h);
    expect(h.routeNativeElement!.querySelector('nav[aria-label="Documentación legal"]')).toBeNull();
  });
  it('retains only username and email in memory across legal navigation and clears passwords and confirmations', async () => {
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const save = vi.spyOn(TestBed.inject(RegistrationDraftService), 'save');
    const h = await RouterTestingHarness.create('/registro?returnTo=%2Faves%2Fchucao');
    await settle(h);
    await fill(h, 'username', 'Exploradora de prueba');
    await fill(h, 'email', 'exploradora@example.test');
    await fill(h, 'password', 'SoloPrueba-123');
    await fill(h, 'confirmation', 'SoloPrueba-123');
    h.routeNativeElement!.querySelector<HTMLInputElement>('#register-terms')!.click();
    await settle(h);
    h.routeNativeElement!.querySelector<HTMLAnchorElement>(
      'label[for="register-terms"] a',
    )!.click();
    await settle(h);
    expect(TestBed.inject(Router).url).toContain('/terminos-y-condiciones');
    expect(save).toHaveBeenCalledWith({
      username: 'Exploradora de prueba',
      email: 'exploradora@example.test',
    });
    expect(JSON.stringify(save.mock.calls)).not.toContain('SoloPrueba');
    h.routeNativeElement!.querySelector<HTMLAnchorElement>('.return-register')!.click();
    await settle(h);
    const input = (name: string) =>
      h.routeNativeElement!.querySelector<HTMLInputElement>('#register-' + name)!;
    expect(input('username').value).toBe('Exploradora de prueba');
    expect(input('email').value).toBe('exploradora@example.test');
    expect(input('password').value).toBe('');
    expect(input('confirmation').value).toBe('');
    expect(input('terms').checked).toBe(false);
    expect(input('privacy').checked).toBe(false);
    expect(
      TestBed.inject(Router).parseUrl(TestBed.inject(Router).url).queryParams['returnTo'],
    ).toBe('/aves/chucao');
    expect(write).not.toHaveBeenCalled();
    TestBed.inject(HttpTestingController).expectNone(() => true);
    // Navigation from the existing public footer also preserves the non-secret draft.
    h.routeNativeElement!.querySelector<HTMLAnchorElement>(
      'nav[aria-label="Documentación legal"] a[href="/politica-de-privacidad"]',
    )!.click();
    await settle(h);
    h.routeNativeElement!.querySelector<HTMLAnchorElement>('.return-register')!.click();
    await settle(h);
    expect(input('username').value).toBe('Exploradora de prueba');
    expect(input('password').value).toBe('');
  });
});
