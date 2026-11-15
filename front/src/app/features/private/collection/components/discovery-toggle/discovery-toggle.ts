import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Bird } from '../../../../../shared/catalog/models/bird';
import { Icon } from '../../../../../shared/components/icon/icon';
import { CollectionService } from '../../services/collection.service';

@Component({
  selector: 'app-discovery-toggle',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button
    type="button"
    class="discovery-toggle"
    [class.discovered]="discovered()"
    [disabled]="!collection.ready() || observations() > 0"
    [attr.aria-pressed]="discovered()"
    [attr.aria-label]="
      (observations()
        ? 'Descubierta por avistamientos: '
        : discovered()
          ? 'Desmarcar especie: '
          : 'Marcar como descubierta: ') + bird().commonName
    "
    (click)="collection.toggleDiscovered(bird().id)"
  >
    <app-icon [name]="discovered() ? 'check' : 'binoculars'" />
    {{
      observations()
        ? 'Descubierta por avistamientos'
        : discovered()
          ? 'Desmarcar especie'
          : 'Marcar como descubierta'
    }}
  </button>`,
  styles: `
    :host {
      display: block;
    }
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      width: 100%;
      min-height: 46px;
      border: 1px solid var(--color-primary);
      border-radius: 7px;
      padding: 0.7rem 0.85rem;
      background: var(--color-primary);
      color: var(--color-surface);
      font-size: var(--font-size-button);
      line-height: var(--line-height-compact);
    }
    button:hover {
      background: var(--color-primary-hover);
    }
    .discovered {
      color: var(--color-success-text);
      background: var(--color-success-soft);
      border-color: var(--color-success-text);
    }
    .discovered:hover {
      background: var(--color-secondary-soft);
    }
    button:disabled {
      cursor: default;
    }
  `,
})
export class DiscoveryToggle {
  readonly bird = input.required<Bird>();
  protected readonly collection = inject(CollectionService);
  protected readonly discovered = computed(() => this.collection.isDiscovered(this.bird().id));
  protected readonly observations = computed(() => this.collection.sightingCount(this.bird().id));
}
