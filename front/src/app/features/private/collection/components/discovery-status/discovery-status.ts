import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Icon } from '../../../../../shared/components/icon/icon';
import { CollectionService } from '../../services/collection.service';

@Component({
  selector: 'app-discovery-status',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class.discovered]="collection.isDiscovered(birdId())">
    <app-icon [name]="collection.isDiscovered(birdId()) ? 'check' : 'binoculars'" />
    {{
      collection.loading()
        ? 'Cargando progreso…'
        : collection.isDiscovered(birdId())
          ? 'Descubierta'
          : 'Pendiente'
    }}
  </span>`,
  styles: `
    :host {
      display: block;
      margin-top: 0.75rem;
    }
    span {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      border-radius: 5px;
      padding: 0.25rem 0.5rem;
      color: var(--color-text-secondary);
      background: var(--color-background);
      font-size: var(--font-size-label);
      line-height: var(--line-height-compact);
    }
    .discovered {
      color: var(--color-success-text);
      background: var(--color-success-soft);
    }
  `,
})
export class DiscoveryStatus {
  readonly birdId = input.required<string>();
  protected readonly collection = inject(CollectionService);
}
