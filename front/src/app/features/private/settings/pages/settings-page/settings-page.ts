import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DEMO_OBSERVER_NAME } from '../../../../../shared/session/demo-session.service';
import { CollectionService } from '../../../collection/services/collection.service';
import { SightingsService } from '../../../sightings/services/sightings.service';
import { PersonalDataEraseResult, PersonalDataService } from '../../services/personal-data.service';
import { PreferencesService } from '../../services/preferences.service';

@Component({
  selector: 'app-settings-page',
  imports: [FormsModule],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsPage {
  private readonly destroyRef = inject(DestroyRef);
  protected readonly name = DEMO_OBSERVER_NAME;
  protected readonly preferences = inject(PreferencesService);
  protected readonly collection = inject(CollectionService);
  protected readonly sightings = inject(SightingsService);
  protected readonly personalData = inject(PersonalDataService);
  protected readonly preferenceResult = signal('');
  protected readonly eraseResult = signal<PersonalDataEraseResult | null>(null);
  protected readonly eraseError = signal('');
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('eraseDialog');
  private readonly cancelButton = viewChild.required<ElementRef<HTMLButtonElement>>('cancelButton');
  private readonly eraseButton = viewChild.required<ElementRef<HTMLButtonElement>>('eraseButton');

  protected changePrivacy(value: 'private' | 'public'): void {
    this.preferenceResult.set(
      this.preferences.setProfileVisibility(value)
        ? 'Privacidad guardada en este navegador.'
        : 'La privacidad se aplica durante esta visita, pero no pudo guardarse. Revisa el almacenamiento.',
    );
  }
  protected changeRegion(value: string): void {
    const saved = this.preferences.setDefaultRegion(value || null);
    this.preferenceResult.set(
      saved
        ? 'Preferencia guardada en este navegador.'
        : 'La región se usará durante esta visita, pero no pudimos guardarla. Revisa el permiso de almacenamiento.',
    );
  }

  protected openEraseDialog(): void {
    if (this.personalData.busy()) return;
    const dialog = this.dialog().nativeElement;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    this.cancelButton().nativeElement.focus();
  }

  protected closeEraseDialog(event?: Event): void {
    event?.preventDefault();
    if (this.personalData.busy()) return;
    const dialog = this.dialog().nativeElement;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
    this.eraseButton().nativeElement.focus();
  }

  protected cycleDialogFocus(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const dialog = this.dialog().nativeElement;
    const buttons = dialog.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
    const first = buttons[0],
      last = buttons[buttons.length - 1];
    const focused = dialog.ownerDocument.activeElement;
    if (!first || (event.shiftKey && focused === first) || (!event.shiftKey && focused === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }

  protected async confirmErase(): Promise<void> {
    if (!this.dialog().nativeElement.open || this.personalData.busy()) return;
    this.eraseError.set('');
    this.dialog().nativeElement.focus();
    try {
      const result = await this.personalData.erase();
      if (this.destroyRef.destroyed) return;
      this.eraseResult.set(result);
      this.closeEraseDialog();
    } catch {
      if (this.destroyRef.destroyed) return;
      this.eraseError.set(
        'No pudimos completar la eliminación. Revisa el almacenamiento y vuelve a intentarlo.',
      );
    }
  }
}
