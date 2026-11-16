import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PREFERENCES_STORAGE } from '../../services/preferences.service';
import { DEFAULT_PREFERENCES } from '../../models/preferences';
import { PersonalDataService } from '../../services/personal-data.service';
import { SettingsPage } from './settings-page';

describe('Settings page and explicit erasure confirmation', () => {
  let erase: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    erase = vi.fn(async () => ({
      collectionsDeleted: true,
      sightingsDeleted: true,
      photosDeleted: true,
      complete: true,
    }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: PersonalDataService, useValue: { busy: signal(false), erase } },
        {
          provide: PREFERENCES_STORAGE,
          useValue: {
            load: () => ({ preferences: DEFAULT_PREFERENCES, issue: null }),
            save: () => true,
          },
        },
      ],
    });
  });
  it('shows account, preferences and storage with 16 regions and no credential inputs', async () => {
    const fixture = TestBed.createComponent(SettingsPage);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(Array.from(element.querySelectorAll('.settings-card h2'), (h) => h.textContent)).toEqual(
      ['Cuenta', 'Preferencias', 'Privacidad', 'Datos y almacenamiento'],
    );
    expect(element.querySelectorAll('#default-region option')).toHaveLength(17);
    expect(element.querySelectorAll('input')).toHaveLength(0);
    expect(element.textContent).toContain('Español');
    expect(erase).not.toHaveBeenCalled();
  });
  it('selects the stored region after dynamic options render and saves subsequent choices', async () => {
    const save = vi.fn(() => true);
    TestBed.overrideProvider(PREFERENCES_STORAGE, {
      useValue: {
        load: () => ({ preferences: { version: 1, defaultRegionId: 'CL-LL' }, issue: null }),
        save,
      },
    });
    const fixture = TestBed.createComponent(SettingsPage);
    await fixture.whenStable();
    const select = fixture.nativeElement.querySelector('#default-region') as HTMLSelectElement;
    expect(select.value).toBe('CL-LL');
    expect(save).not.toHaveBeenCalled();
    select.value = 'CL-MA';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    expect(save).toHaveBeenCalledWith({ version: 1, defaultRegionId: 'CL-MA' });
  });
  it('allows accessible profile privacy changes and shows persistence feedback', async () => {
    const fixture = TestBed.createComponent(SettingsPage);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const select = element.querySelector<HTMLSelectElement>('#profile-visibility')!;
    expect(select.value).toBe('private');
    expect(element.querySelector('label[for="profile-visibility"]')).toBeTruthy();
    select.value = 'public';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    expect(element.textContent).toContain('Privacidad guardada');
    expect(element.textContent).toContain('No están publicados');
  });
  it('does not erase on opening, cancelling or pressing Escape, and restores focus', async () => {
    const fixture = TestBed.createComponent(SettingsPage);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement,
      trigger = element.querySelector('.erase-area button') as HTMLButtonElement;
    trigger.click();
    await fixture.whenStable();
    expect(element.querySelector('dialog')?.open).toBe(true);
    expect(erase).not.toHaveBeenCalled();
    (element.querySelector('.dialog-actions button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(element.querySelector('dialog')?.open).toBe(false);
    expect(document.activeElement).toBe(trigger);
    trigger.click();
    element.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(element.querySelector('dialog')?.open).toBe(false);
    expect(erase).not.toHaveBeenCalled();
  });
  it('requires the open confirmation dialog before deletion and displays the result', async () => {
    const fixture = TestBed.createComponent(SettingsPage);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    (element.querySelector('.confirm-erase') as HTMLButtonElement).click();
    expect(erase).not.toHaveBeenCalled();
    (element.querySelector('.erase-area button') as HTMLButtonElement).click();
    (element.querySelector('.confirm-erase') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(erase).toHaveBeenCalledOnce();
    expect(element.querySelector('dialog')?.open).toBe(false);
    expect(element.querySelector('.erase-result')?.getAttribute('role')).toBe('status');
    expect(element.querySelector('.erase-result')?.textContent).toContain(
      'Datos personales locales eliminados.',
    );
  });
  it('keeps Tab and Shift+Tab inside the confirmation actions', async () => {
    const fixture = TestBed.createComponent(SettingsPage);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    (element.querySelector('.erase-area button') as HTMLButtonElement).click();
    const cancel = element.querySelector('.dialog-actions button') as HTMLButtonElement;
    const confirm = element.querySelector('.confirm-erase') as HTMLButtonElement;
    cancel.focus();
    const backwards = new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    cancel.dispatchEvent(backwards);
    expect(backwards.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(confirm);
    const forwards = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    confirm.dispatchEvent(forwards);
    expect(forwards.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(cancel);
    expect(erase).not.toHaveBeenCalled();
  });
  it('shows partial failures as an alert and offers a confirmed retry instead of a false success', async () => {
    erase.mockResolvedValueOnce({
      collectionsDeleted: true,
      sightingsDeleted: true,
      photosDeleted: false,
      complete: false,
    });
    const fixture = TestBed.createComponent(SettingsPage);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    (element.querySelector('.erase-area button') as HTMLButtonElement).click();
    (element.querySelector('.confirm-erase') as HTMLButtonElement).click();
    await fixture.whenStable();
    const result = element.querySelector('.erase-result')!;
    expect(result.getAttribute('role')).toBe('alert');
    expect(result.textContent).toContain('limpieza pendiente');
    expect(result.textContent).toContain('reintentar con confirmación');
    expect(erase).toHaveBeenCalledOnce();
  });
});
