import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Icon } from '../../../../../shared/components/icon/icon';
import { CollectionService } from '../../services/collection.service';

@Component({
  selector: 'app-collection-storage-notice',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (collection.storageNotice()) {
    <p role="status"><app-icon name="info" />{{ collection.storageNotice() }}</p>
  }`,
  styles: `
    p {
      display: flex;
      gap: 0.6rem;
      align-items: flex-start;
      border: 1px solid var(--color-border);
      border-radius: 8px;
      padding: 1rem;
      background: var(--color-warning-soft);
      color: var(--color-text);
      font-size: var(--font-size-secondary);
      line-height: var(--line-height-body);
    }
    app-icon {
      margin-top: 0.2rem;
      color: var(--color-deep-blue);
    }
  `,
})
export class StorageNotice {
  protected readonly collection = inject(CollectionService);
}
