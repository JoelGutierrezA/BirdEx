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
import { CommunityFeedSighting } from '../../models/community';
import { CommunitySightingCard } from '../community-sighting-card/community-sighting-card';
@Component({
  selector: 'app-community-sighting-detail',
  imports: [CommunitySightingCard],
  template: `<dialog
    #dialog
    aria-modal="true"
    aria-labelledby="public-detail-title"
    aria-describedby="public-detail-hint"
    (cancel)="close($event)"
    (keydown)="trapFocus($event)"
  >
    <header>
      <h2 id="public-detail-title">Detalle del avistamiento</h2>
      <button #closeButton type="button" class="close-button" (click)="close()">Cerrar</button>
    </header>
    <p id="public-detail-hint">
      Datos públicos de demostración. Las imágenes son referencias del catálogo; no documentan un
      encuentro real.
    </p>
    <app-community-sighting-card [sighting]="record()" [explorer]="true" />
    <dl>
      <div>
        <dt>Identificador público del registro</dt>
        <dd>{{ record().id }}</dd>
      </div>
      <div>
        <dt>Identificador de especie</dt>
        <dd>{{ record().bird.id }}</dd>
      </div>
      <div>
        <dt>Identificador público del observador</dt>
        <dd>{{ record().observer.id }}</dd>
      </div>
      <div>
        <dt>Avatar del observador (iniciales)</dt>
        <dd>{{ record().observer.initials }}</dd>
      </div>
    </dl>
  </dialog>`,
  styles: `
    dialog {
      width: min(640px, calc(100% - 24px));
      max-height: calc(100svh - 32px);
      overflow-y: auto;
      padding: 1.25rem;
      border: 1px solid var(--color-control-border);
      border-radius: 14px;
      background: var(--color-surface);
      color: var(--color-text);
    }
    dialog::backdrop {
      background: color-mix(in srgb, var(--color-deep-blue) 65%, transparent);
    }
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 1rem;
    }
    h2 {
      margin: 0;
      font-size: var(--font-size-h2-mobile);
    }
    .close-button {
      min-height: 44px;
      padding: 0.6rem 1rem;
      border: 1px solid var(--color-primary);
      border-radius: 6px;
      background: var(--color-primary);
      color: white;
      font: inherit;
      cursor: pointer;
    }
    .close-button:focus-visible {
      outline: 3px solid #20b8b0;
      outline-offset: 3px;
    }
    p,
    dl {
      font-size: var(--font-size-secondary);
    }
    dl {
      margin-bottom: 0;
    }
    dl div {
      margin-top: 0.7rem;
    }
    dt {
      color: var(--color-text-secondary);
    }
    dd {
      margin: 0.15rem 0;
      overflow-wrap: anywhere;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommunitySightingDetail {
  readonly record = input.required<CommunityFeedSighting>();
  readonly returnFocusTo = input<HTMLElement | null>(null);
  readonly closed = output<void>();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly blocked: Element[] = [];
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly closeButton = viewChild.required<ElementRef<HTMLButtonElement>>('closeButton');
  constructor() {
    afterNextRender(() => {
      let branch: Element = this.host.nativeElement;
      while (branch.parentElement && branch.tagName !== 'BODY') {
        for (const sibling of Array.from(branch.parentElement.children)) {
          if (sibling !== branch && !sibling.hasAttribute('inert')) {
            sibling.setAttribute('inert', '');
            this.blocked.push(sibling);
          }
        }
        branch = branch.parentElement;
      }
      const dialog = this.dialog().nativeElement;
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
      this.closeButton().nativeElement.focus();
    });
    inject(DestroyRef).onDestroy(() => {
      const dialog = this.dialog().nativeElement;
      if (typeof dialog.close === 'function' && dialog.open) dialog.close();
      for (const element of this.blocked) element.removeAttribute('inert');
      const opener = this.returnFocusTo();
      if (opener?.isConnected) opener.focus();
    });
  }
  protected close(event?: Event): void {
    event?.preventDefault();
    this.closed.emit();
  }
  protected trapFocus(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.close(event);
      return;
    }
    if (event.key !== 'Tab') return;
    const dialog = this.dialog().nativeElement;
    const controls = dialog.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]');
    const first = controls[0],
      last = controls[controls.length - 1],
      focused = dialog.ownerDocument.activeElement;
    if (event.shiftKey && focused === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && focused === last) {
      event.preventDefault();
      first?.focus();
    }
  }
}
