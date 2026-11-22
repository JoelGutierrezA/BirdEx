import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { signal } from '@angular/core';
import { routes } from '../../../app.routes';
import { SESSION_ACCESS } from '../../../shared/session/demo-session.service';
import { PasswordRecoveryPage } from './password-recovery-page';
import { AuthService } from '../../../shared/auth/auth.service';
import { APP_ENVIRONMENT } from '../../../shared/config/app-environment';

describe('Password recovery demo form', () => {
  let fixture: ComponentFixture<PasswordRecoveryPage>;
  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(PasswordRecoveryPage);
    await fixture.whenStable();
  });
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  const email = () => fixture.nativeElement.querySelector('#recovery-email') as HTMLInputElement;
  const button = () =>
    fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;
  async function fill(value: string) {
    email().value = value;
    email().dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
  }
  async function blur() {
    email().dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }
  async function submit() {
    const event = new Event('submit', { bubbles: true, cancelable: true });
    fixture.nativeElement.querySelector('form').dispatchEvent(event);
    await fixture.whenStable();
    return event;
  }
  it('starts with an empty labeled email and disables submission without premature errors', () => {
    expect(email().value).toBe('');
    expect(email().type).toBe('email');
    expect(email().placeholder).toBe('nombre@correo.com');
    expect(email().required).toBe(true);
    expect(button().disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('label[for="recovery-email"]')?.textContent).toBe(
      'Correo electrónico',
    );
    expect(email().hasAttribute('aria-invalid')).toBe(false);
    expect(fixture.nativeElement.querySelector('#recovery-notice')).toBeNull();
  });
  it('validates required email on blur and focuses it on invalid submit', async () => {
    await blur();
    expect(fixture.nativeElement.querySelector('#recovery-email-error')?.textContent).toContain(
      'Escribe tu correo',
    );
    expect(email().getAttribute('aria-describedby')).toBe('recovery-email-error');
    const event = await submit();
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(email());
    expect(button().disabled).toBe(true);
  });
  it.each(['sin-arroba', 'ave@', 'ave con espacios@example.test'])(
    'rejects malformed email %s',
    async (value) => {
      await fill(value);
      await blur();
      expect(button().disabled).toBe(true);
      expect(fixture.nativeElement.querySelector('#recovery-email-error')?.textContent).toContain(
        'válido',
      );
    },
  );
  it('trims outer whitespace before validating without changing the address case', async () => {
    await fill('  Ave@Correo.test  ');
    expect(email().value).toBe('Ave@Correo.test');
    expect(button().disabled).toBe(false);
    await fill('   ');
    await blur();
    expect(email().value).toBe('');
    expect(button().disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('#recovery-email-error')?.textContent).toContain(
      'Escribe tu correo',
    );
  });
  it('shows only an availability notice without account lookups, email requests, storage writes or logging', async () => {
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const log = vi.spyOn(console, 'log');
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    await fill('ave@example.test');
    await submit();
    const notice = fixture.nativeElement.querySelector('#recovery-notice') as HTMLElement;
    expect(notice.textContent).toContain(
      'La recuperación de contraseñas estará disponible cuando habilitemos las cuentas de BirdEx. Por ahora puedes regresar al inicio de sesión.',
    );
    expect(notice.textContent).toContain('No se envió ningún correo');
    expect(notice.getAttribute('role')).toBe('status');
    expect(document.activeElement).toBe(notice);
    expect(notice.textContent).not.toContain('ave@example.test');
    expect(fixture.nativeElement.querySelector('a.return-login')?.getAttribute('href')).toBe(
      '/login',
    );
    expect(write).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
    TestBed.inject(HttpTestingController).expectNone(() => true);
  });
  it('keeps a single informative region during repeated submits and clears it when editing', async () => {
    await fill('ave@example.test');
    const form = fixture.nativeElement.querySelector('form');
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('#recovery-notice')).toHaveLength(1);
    expect(button().disabled).toBe(false);
    await fill('otra@example.test');
    expect(fixture.nativeElement.querySelector('#recovery-notice')).toBeNull();
  });
});

describe('Password recovery public navigation', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        {
          provide: SESSION_ACCESS,
          useValue: {
            isActive: signal(false),
            isAdmin: signal(false),
            storageAvailable: signal(true),
            end: () => undefined,
          },
        },
      ],
    }),
  );
  async function settle(h: RouterTestingHarness) {
    await h.fixture.whenStable();
    h.detectChanges();
  }
  it('retains password recovery and the safe internal destination when real login is enabled', async () => {
    TestBed.overrideProvider(APP_ENVIRONMENT, {
      useValue: { production: true, mode: 'real', adminDemoEnabled: false },
    });
    TestBed.overrideProvider(AuthService, {
      useValue: {
        real: true,
        error: signal(''),
        hasSession: signal(false),
        isActive: signal(false),
        ensureReady: async () => undefined,
      },
    });
    const h = await RouterTestingHarness.create('/login?returnTo=%2Faves%2Fchucao');
    await settle(h);
    const link = h.routeNativeElement!.querySelector<HTMLAnchorElement>('.forgot-password')!;
    expect(link.textContent?.trim()).toBe('¿Olvidaste tu contraseña?');
    expect(link.closest('fieldset')).toBeNull();
    expect(link.tabIndex).toBe(0);
    link.click();
    await settle(h);
    expect(TestBed.inject(Router).url).toContain('/recuperar-contrasena?');
    expect(h.routeNativeElement!.querySelectorAll('app-public-header')).toHaveLength(1);
    expect(h.routeNativeElement!.querySelectorAll('app-brand-footer')).toHaveLength(1);
    expect(h.routeNativeElement!.querySelector('app-sidebar,app-bottom-navigation')).toBeNull();
    h.routeNativeElement!.querySelector<HTMLAnchorElement>('.return-login')!.click();
    await settle(h);
    expect(
      TestBed.inject(Router).parseUrl(TestBed.inject(Router).url).queryParams['returnTo'],
    ).toBe('/aves/chucao');
    expect(TestBed.inject(Router).url).toContain('/login?');
    expect(h.routeNativeElement!.querySelector('button.real-entry')).toBeTruthy();
    expect(h.routeNativeElement!.querySelector('button.admin-entry')).toBeNull();
  });
  it('opens directly in the shared layout with keyboard-accessible skip and return links', async () => {
    const h = await RouterTestingHarness.create('/recuperar-contrasena');
    await settle(h);
    expect(h.routeNativeElement!.tagName.toLowerCase()).toBe('app-public-layout');
    expect(h.routeNativeElement!.querySelector('h1')?.textContent).toBe(
      '¿Olvidaste tu contraseña?',
    );
    const main = h.routeNativeElement!.querySelector<HTMLElement>('main')!;
    main.scrollIntoView = vi.fn();
    h.routeNativeElement!.querySelector<HTMLAnchorElement>('.skip-link')!.click();
    expect(document.activeElement).toBe(main);
    expect(h.routeNativeElement!.querySelector('a.return-login')?.getAttribute('href')).toBe(
      '/login',
    );
    expect(h.routeNativeElement!.querySelector('input[type="password"]')).toBeNull();
  });
});

describe('Real recovery delivery errors', () => {
  it('removes a previous neutral notice when a repeated request fails', async () => {
    const recover = vi.fn().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { real: true, recover } }],
    });
    const fixture = TestBed.createComponent(PasswordRecoveryPage);
    await fixture.whenStable();
    const email = fixture.nativeElement.querySelector('#recovery-email') as HTMLInputElement;
    email.value = 'test@example.test';
    email.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    const submit = async () => {
      fixture.nativeElement
        .querySelector('form')
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await submit();
    expect(fixture.nativeElement.querySelector('#recovery-notice')).not.toBeNull();
    recover.mockRejectedValue(new Error('SMTP unavailable'));
    await submit();
    expect(fixture.nativeElement.querySelector('#recovery-notice')).toBeNull();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();
  });
});
