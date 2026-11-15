import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CatalogService } from '../../../../../shared/catalog/services/catalog.service';
@Component({
  selector: 'app-catalog-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (catalog.storageNotice()) {
    <div role="status">
      <p>{{ catalog.storageNotice() }}</p>
      <button type="button" class="text-button" (click)="catalog.reload()">
        Reintentar lectura del catálogo
      </button>
    </div>
  }`,
  styles: `
    div {
      margin: 1rem 0;
      padding: 1rem;
      border: 1px solid var(--color-control-border);
      border-radius: 8px;
      background: var(--color-warning-soft);
      font-size: var(--font-size-secondary);
    }
    p {
      margin: 0 0 0.5rem;
    }
    button {
      min-height: 44px;
    }
  `,
})
export class CatalogNotice {
  protected readonly catalog = inject(CatalogService);
}
