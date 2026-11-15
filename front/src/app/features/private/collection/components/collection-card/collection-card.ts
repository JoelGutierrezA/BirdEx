import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CollectionView } from '../../models/collection';
import { CollectionProgress } from '../collection-progress/collection-progress';
import { Icon } from '../../../../../shared/components/icon/icon';

@Component({
  selector: 'app-collection-card',
  imports: [CollectionProgress, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<article [class.selected]="selected()">
    <h3>
      <button
        type="button"
        class="collection-open"
        [attr.aria-pressed]="selected()"
        [attr.aria-label]="'Abrir colección: ' + collection().name"
        (click)="select.emit(collection().id)"
      >
        <app-icon [name]="collection().kind === 'custom' ? 'collection' : 'map'" />
        <span>{{ collection().name }}</span>
        <app-icon name="arrow" />
      </button>
    </h3>
    @if (collection().description && collection().kind === 'custom') {
      <p class="description">{{ collection().description }}</p>
    }
    <app-collection-progress [progress]="collection().progress" [label]="collection().name" />
    @if (collection().kind === 'custom') {
      <div class="actions">
        <button
          type="button"
          class="text-button"
          [attr.aria-label]="'Editar colección: ' + collection().name"
          (click)="edit.emit(collection().id)"
        >
          Editar
        </button>
        <button
          type="button"
          class="text-button"
          [attr.aria-label]="'Eliminar colección: ' + collection().name"
          (click)="remove.emit(collection().id)"
        >
          Eliminar
        </button>
      </div>
    }
  </article>`,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    article {
      height: 100%;
      border: 1px solid var(--color-border);
      border-radius: 12px;
      padding: 1.2rem;
      background: var(--color-surface);
    }
    .selected {
      border-color: var(--color-primary);
      box-shadow: inset 0 0 0 1px var(--color-primary);
    }
    .collection-open {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      width: 100%;
      min-height: 44px;
      padding: 0;
      border: 0;
      color: var(--color-primary);
      background: none;
      text-align: left;
    }
    h3 {
      margin: 0;
    }
    .collection-open > span {
      flex: 1;
      min-width: 0;
      margin: 0;
      font-family: var(--font-family-display);
      font-size: var(--font-size-h3-mobile);
      color: var(--color-deep-blue);
    }
    .collection-open:hover span {
      color: var(--color-primary);
      text-decoration: underline;
    }
    app-collection-progress {
      margin-top: 1rem;
    }
    .description {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      margin: 0.6rem 0;
      color: var(--color-text-secondary);
      font-size: var(--font-size-secondary);
    }
    .actions {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      margin-top: 0.8rem;
    }
  `,
})
export class CollectionCard {
  readonly collection = input.required<CollectionView>();
  readonly selected = input(false);
  readonly select = output<string>();
  readonly edit = output<string>();
  readonly remove = output<string>();
}
