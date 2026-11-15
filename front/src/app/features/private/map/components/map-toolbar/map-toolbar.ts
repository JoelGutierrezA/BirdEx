import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Icon } from '../../../../../shared/components/icon/icon';

@Component({
  selector: 'app-map-toolbar',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button
      type="button"
      class="button button-primary"
      (click)="locate.emit()"
      [disabled]="locating()"
    >
      <app-icon name="locate" />{{ locating() ? 'Buscando…' : 'Mi ubicación' }}</button
    ><button class="map-reset" type="button" (click)="reset.emit()">
      <app-icon name="map" /> Ver Chile
    </button>`,
  styles: `
    :host {
      position: absolute;
      z-index: 3;
      top: 1rem;
      left: 1rem;
      right: 3.6rem;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      pointer-events: none;
    }
    button {
      pointer-events: auto;
    }
    .button {
      padding: 0.6rem 0.8rem;
      gap: 0.5rem;
    }
    .button:disabled {
      cursor: wait;
    }
    .map-reset {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      min-height: 44px;
      border: 1px solid var(--color-control-border);
      border-radius: 6px;
      padding: 0.55rem 0.7rem;
      background: var(--color-surface);
      color: var(--color-primary);
      font-size: var(--font-size-button);
      font-weight: var(--font-weight-semibold);
    }
    .map-reset:hover {
      background: var(--color-secondary-soft);
    }
    @media (max-width: 768px) {
      :host {
        top: 0.75rem;
        left: 0.75rem;
        gap: 0.4rem;
      }
    }
  `,
})
export class MapToolbar {
  readonly locating = input(false);
  readonly locate = output<void>();
  readonly reset = output<void>();
}
