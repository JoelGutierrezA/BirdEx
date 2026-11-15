import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CollectionProgress as Progress } from '../../models/collection';

@Component({
  selector: 'app-collection-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="progress-label">
      <span>{{ progress().discovered }} de {{ progress().total }} descubiertas</span>
      <strong>{{ progress().percentage }} %</strong>
    </div>
    <progress
      [value]="progress().discovered"
      [max]="progress().total || 1"
      [attr.aria-label]="label() + ': ' + progress().percentage + ' %'"
      [attr.aria-valuetext]="
        progress().discovered +
        ' descubiertas, ' +
        progress().pending +
        ' pendientes, de ' +
        progress().total
      "
    >
      {{ progress().percentage }} %
    </progress>
    <p>{{ progress().pending }} pendientes · {{ progress().total }} especies disponibles</p>`,
  styles: `
    :host {
      display: block;
    }
    .progress-label {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 0.5rem;
      color: var(--color-text-secondary);
      font-size: var(--font-size-secondary);
    }
    strong {
      color: var(--color-deep-blue);
      background: var(--color-warning-soft);
      padding-inline: 0.4rem;
      border-radius: 4px;
    }
    progress {
      display: block;
      width: 100%;
      height: 9px;
      margin: 0.55rem 0;
      border: 0;
      border-radius: 8px;
      overflow: hidden;
      appearance: none;
      background: var(--color-border);
      accent-color: var(--color-success-text);
    }
    progress::-webkit-progress-bar {
      background: var(--color-border);
      border-radius: 8px;
    }
    progress::-webkit-progress-value {
      background: var(--color-success-text);
      border-radius: 8px;
    }
    progress::-moz-progress-bar {
      background: var(--color-success-text);
      border-radius: 8px;
    }
    p {
      margin: 0;
      color: var(--color-text-secondary);
      font-size: var(--font-size-secondary);
    }
  `,
})
export class CollectionProgress {
  readonly progress = input.required<Progress>();
  readonly label = input('Progreso de la colección');
}
