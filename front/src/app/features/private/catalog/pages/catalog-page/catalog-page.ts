import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { Icon } from '../../../../../shared/components/icon/icon';
import { BirdCard } from '../../components/bird-card/bird-card';
import { CatalogFilters as FiltersPanel } from '../../components/catalog-filters/catalog-filters';
import {
  CatalogFilters,
  CatalogState,
  EMPTY_FILTERS,
} from '../../../../../shared/catalog/models/catalog';
import { CatalogService } from '../../../../../shared/catalog/services/catalog.service';

@Component({
  selector: 'app-catalog-page',
  imports: [Icon, BirdCard, FiltersPanel],
  templateUrl: './catalog-page.html',
  styleUrl: './catalog-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogPage {
  protected readonly catalog = inject(CatalogService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly filters$ = this.route.queryParamMap.pipe(
    map((params): CatalogFilters => ({
      q: params.get('q') ?? '',
      region: params.get('region') ?? '',
      habitat: params.get('habitat') ?? '',
      family: params.get('family') ?? '',
    })),
  );

  protected readonly filters = toSignal(this.filters$, { initialValue: EMPTY_FILTERS });
  protected readonly options = toSignal(this.catalog.getOptions(), {
    initialValue: { countries: [], regions: [], habitats: [], families: [] },
  });
  protected readonly state = toSignal(
    this.filters$.pipe(
      switchMap((filters) =>
        this.catalog.search(filters).pipe(
          map((birds): CatalogState => ({ birds, loading: false, error: false })),
          startWith<CatalogState>({ birds: [], loading: true, error: false }),
          catchError(() => of<CatalogState>({ birds: [], loading: false, error: true })),
        ),
      ),
    ),
    { initialValue: { birds: [], loading: true, error: false } as CatalogState },
  );
  protected readonly active = computed(() => Object.values(this.filters()).some(Boolean));
  protected readonly queryParams = computed(() =>
    Object.fromEntries(Object.entries(this.filters()).filter(([, value]) => Boolean(value))),
  );

  protected updateFilter(change: { key: keyof CatalogFilters; value: string }): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [change.key]: change.value || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected clearFilters(): void {
    void this.router.navigate(['/aves'], { replaceUrl: true });
  }
}
