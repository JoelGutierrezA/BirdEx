import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { FormGroupDirective } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { DemoSessionService } from '../../../shared/session/demo-session.service';
import { RegisterPage } from './register-page';

describe('Local registration form', () => {
  let fixture: ComponentFixture<RegisterPage>;
  const startSession = vi.fn();
  beforeEach(async () => {
    startSession.mockClear();
    TestBed.configureTestingModule({
      imports: [RegisterPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: DemoSessionService, useValue: { isActive: signal(false), start: startSession } },
      ],
    });
    fixture = TestBed.createComponent(RegisterPage);
    await fixture.whenStable();
  });
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  const input = (name: string) =>
    fixture.nativeElement.querySelector('#register-' + name) as HTMLInputElement;
  async function fill(name: string, value: string) {
    input(name).value = value;
    input(name).dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
  }
  async function blur(name: string) {
    input(name).dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }
  async function submit() {
    const event = new Event('submit', { bubbles: true, cancelable: true });
    fixture.nativeElement.querySelector('form').dispatchEvent(event);
    await fixture.whenStable();
    return event;
  }
  async function validValues(includeLegal = true) {
    for (const [field, value] of [
      ['username', 'Exploradora de prueba'],
      ['email', 'exploradora@example.test'],
      ['password', 'SoloPrueba-123'],
      ['confirmation', 'SoloPrueba-123'],
    ])
      await fill(field, value);
    if (includeLegal) {
      input('terms').click();
      input('privacy').click();
      await fixture.whenStable();
    }
  }
  it('labels all required inputs without showing a submission notice initially', () => {
    expect(fixture.nativeElement.querySelector('h1').textContent).toBe('Crea tu cuenta');
    expect(fixture.nativeElement.querySelectorAll('input[required]')).toHaveLength(6);
    for (const field of ['username', 'email', 'password', 'confirmation']) {
      expect(
        fixture.nativeElement.querySelector('label[for="register-' + field + '"]'),
      ).toBeTruthy();
      expect(input(field).hasAttribute('aria-invalid')).toBe(false);
    }
    expect(fixture.nativeElement.querySelector('#registration-notice')).toBeNull();
  });
  it('starts with independent unchecked legal confirmations and labeled legal links', () => {
    expect(input('terms').checked).toBe(false);
    expect(input('privacy').checked).toBe(false);
    expect(
      fixture.nativeElement.querySelector('label[for="register-terms"] a')?.getAttribute('href'),
    ).toBe('/terminos-y-condiciones');
    expect(
      fixture.nativeElement.querySelector('label[for="register-privacy"] a')?.getAttribute('href'),
    ).toBe('/politica-de-privacidad');
  });
  it('requires each confirmation independently and only validates the demo when both are checked', async () => {
    await validValues(false);
    await submit();
    expect(input('terms').getAttribute('aria-invalid')).toBe('true');
    expect(input('privacy').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(input('terms'));
    input('terms').click();
    await fixture.whenStable();
    await submit();
    expect(fixture.nativeElement.querySelector('#registration-notice')).toBeNull();
    expect(document.activeElement).toBe(input('privacy'));
    input('terms').click();
    input('privacy').click();
    await fixture.whenStable();
    await submit();
    expect(fixture.nativeElement.querySelector('#registration-notice')).toBeNull();
    expect(document.activeElement).toBe(input('terms'));
    input('terms').click();
    await fixture.whenStable();
    await submit();
    expect(fixture.nativeElement.querySelector('#registration-notice')?.textContent).toContain(
      'No se creó una cuenta',
    );
    expect(startSession).not.toHaveBeenCalled();
  });
  it('prevents native submission, associates required errors and focuses the first invalid input', async () => {
    expect((await submit()).defaultPrevented).toBe(true);
    expect(fixture.nativeElement.querySelectorAll('input[aria-invalid="true"]')).toHaveLength(6);
    expect(document.activeElement).toBe(input('username'));
    for (const field of ['username', 'email', 'password', 'confirmation']) {
      const errorId = input(field).getAttribute('aria-describedby')!.split(' ').at(-1);
      expect(fixture.nativeElement.querySelector('#' + errorId)?.textContent.trim()).toBeTruthy();
    }
    expect(startSession).not.toHaveBeenCalled();
  });
  it('rejects a username containing only spaces', async () => {
    await fill('username', '   ');
    await blur('username');
    expect(fixture.nativeElement.querySelector('#register-username-error').textContent).toContain(
      'solo espacios',
    );
  });
  it.each(['sin-arroba', 'ave@', '@example.test', 'ave example@test.test'])(
    'rejects malformed email %s',
    async (email) => {
      await fill('email', email);
      await blur('email');
      expect(input('email').getAttribute('aria-invalid')).toBe('true');
      expect(fixture.nativeElement.querySelector('#register-email-error').textContent).toContain(
        'válido',
      );
    },
  );
  it('enforces the minimum password length and clears its error after correction', async () => {
    await fill('password', '1234567');
    await blur('password');
    expect(fixture.nativeElement.querySelector('#register-password-error').textContent).toContain(
      '8 caracteres',
    );
    await fill('password', '12345678');
    expect(input('password').hasAttribute('aria-invalid')).toBe(false);
    expect(fixture.nativeElement.querySelector('#register-password-error')).toBeNull();
  });
  it('revalidates confirmation when either password changes', async () => {
    await fill('password', 'SoloPrueba-123');
    await fill('confirmation', 'OtraPrueba-123');
    await blur('confirmation');
    expect(
      fixture.nativeElement.querySelector('#register-confirmation-error').textContent,
    ).toContain('no coinciden');
    await fill('confirmation', 'SoloPrueba-123');
    expect(fixture.nativeElement.querySelector('#register-confirmation-error')).toBeNull();
    await fill('password', 'CambioPrueba-123');
    expect(input('confirmation').getAttribute('aria-invalid')).toBe('true');
    expect(fixture.nativeElement.querySelector('#registration-notice')).toBeNull();
  });
  it.each([
    ['password', 'Mostrar contraseña', 'Ocultar contraseña'],
    ['confirmation', 'Mostrar confirmación de contraseña', 'Ocultar confirmación de contraseña'],
  ])('toggles %s without changing its value or submitting', async (field, show, hide) => {
    await fill(field, 'SoloPrueba-123');
    expect(input(field).type).toBe('password');
    const button = fixture.nativeElement.querySelector(
      'button[aria-label="' + show + '"]',
    ) as HTMLButtonElement;
    expect(button.type).toBe('button');
    button.click();
    await fixture.whenStable();
    expect(input(field).type).toBe('text');
    expect(input(field).value).toBe('SoloPrueba-123');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe(hide);
    expect(fixture.nativeElement.querySelectorAll('.field-error')).toHaveLength(0);
    button.click();
    await fixture.whenStable();
    expect(input(field).type).toBe('password');
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });
  it('validates locally without writes, HTTP, accounts or session and clears password inputs', async () => {
    const storageWrite = vi.spyOn(Storage.prototype, 'setItem');
    const openDatabase = vi.fn();
    vi.stubGlobal('indexedDB', { open: openDatabase });
    await validValues();
    input('confirmation').focus();
    await submit();
    const notice = fixture.nativeElement.querySelector('#registration-notice') as HTMLElement;
    expect(notice.textContent?.trim()).toBe(
      'Formulario de demostración validado. No se creó una cuenta ni se guardaron estas confirmaciones.',
    );
    expect(notice.getAttribute('role')).toBe('status');
    expect(document.activeElement).toBe(notice);
    expect(input('password').value).toBe('');
    expect(input('confirmation').value).toBe('');
    expect(input('username').value).toBe('Exploradora de prueba');
    expect(fixture.nativeElement.querySelectorAll('[aria-invalid="true"]')).toHaveLength(0);
    expect(storageWrite).not.toHaveBeenCalled();
    expect(openDatabase).not.toHaveBeenCalled();
    expect(startSession).not.toHaveBeenCalled();
    TestBed.inject(HttpTestingController).expectNone(() => true);
    await fill('username', 'Otro nombre');
    expect(fixture.nativeElement.querySelector('#registration-notice')).toBeNull();
  });
  it('clears entered passwords from retained form controls when the page is destroyed', async () => {
    await validValues();
    const form = fixture.debugElement
      .query(By.directive(FormGroupDirective))
      .injector.get(FormGroupDirective).control;
    fixture.destroy();
    expect(form.get('password')?.value).toBe('');
    expect(form.get('confirmation')?.value).toBe('');
  });
});
