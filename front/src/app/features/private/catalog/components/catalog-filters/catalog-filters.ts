import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  CatalogFilters as Filters,
  CatalogOptions,
} from '../../../../../shared/catalog/models/catalog';
import { Icon } from '../../../../../shared/components/icon/icon';

@Component({
  selector: 'app-catalog-filters',
  imports: [Icon, FormsModule],
  templateUrl: './catalog-filters.html',
  styleUrl: './catalog-filters.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogFilters {
  readonly filters = input.required<Filters>();
  readonly options = input.required<CatalogOptions>();
  readonly active = input(false);
  readonly filterChange = output<{ key: keyof Filters; value: string }>();
  readonly reset = output<void>();

  protected update(key: keyof Filters, event: Event): void {
    this.filterChange.emit({
      key,
      value: (event.target as HTMLInputElement | HTMLSelectElement).value,
    });
  }
}
