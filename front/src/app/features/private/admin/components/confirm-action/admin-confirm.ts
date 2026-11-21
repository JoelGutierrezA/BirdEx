import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
@Component({
  selector: 'app-admin-confirm',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<dialog
    #dialog
    aria-labelledby="admin-confirm-title"
    (cancel)="dismiss($event)"
    (keydown)="trap($event)"
  >
    <h2 id="admin-confirm-title">{{ title() }}</h2>
    <p>{{ description() }}</p>
    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    }
    <ng-content />
    @if (showActions()) {
      <div class="actions">
        <button type="button" [disabled]="busy()" (click)="dismiss()">Cancelar</button
        ><button type="button" class="confirm" [disabled]="busy()" (click)="confirmed.emit()">
          {{ busy() ? 'Procesando…' : confirmLabel() }}
        </button>
      </div>
    }
  </dialog>`,
  styles: `
    dialog {
      width: min(520px, calc(100% - 32px));
      max-height: calc(100svh - 32px);
      overflow-y: auto;
      padding: 1.5rem;
      border: 1px solid var(--color-control-border);
      border-radius: 12px;
      background: var(--color-surface);
      color: var(--color-text);
    }
    dialog::backdrop {
      background: color-mix(in srgb, var(--color-deep-blue) 60%, transparent);
    }
    h2 {
      font-size: var(--font-size-h2-mobile);
      margin-top: 0;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 0.75rem;
      margin-top: 1.5rem;
    }
    button {
      min-height: 44px;
      padding: 0.7rem 0.9rem;
      border: 1px solid var(--color-control-border);
      border-radius: 7px;
      background: var(--color-surface);
      color: var(--color-primary);
    }
    .confirm {
      background: var(--color-primary);
      color: var(--color-surface);
    }
    .error {
      padding: 0.7rem;
      background: var(--color-warning-soft);
    }
  `,
})
export class AdminConfirm {
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly busy = input(false);
  readonly error = input('');
  readonly confirmLabel = input('Eliminar especie');
  readonly showActions = input(true);
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly document = inject(DOCUMENT);
  constructor() {
    const opener = this.document.activeElement as HTMLElement | null;
    let openedDialog: HTMLDialogElement | undefined;
    afterNextRender(() => {
      const d = this.dialog().nativeElement;
      openedDialog = d;
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
      d.querySelector<HTMLElement>(
        'input:not(:disabled),select:not(:disabled),button:not(:disabled)',
      )?.focus();
    });
    inject(DestroyRef).onDestroy(() => {
      if (openedDialog?.open && typeof openedDialog.close === 'function') openedDialog.close();
      if (opener?.isConnected) opener.focus();
    });
  }
  protected dismiss(event?: Event): void {
    event?.preventDefault();
    if (!this.busy()) {
      const dialog = this.dialog().nativeElement;
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
      this.cancelled.emit();
    }
  }
  protected trap(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const d = this.dialog().nativeElement,
      b = d.querySelectorAll<HTMLElement>(
        'input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],button:not(:disabled)',
      ),
      first = b[0],
      last = b[b.length - 1],
      active = this.document.activeElement;
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first?.focus();
    }
  }
}
