import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { Observable, catchError, defer, map, of, switchMap, tap } from 'rxjs';
import { APP_ENVIRONMENT } from '../../config/app-environment';
import { realAuthAllowed } from '../../session/demo-access';
import { CatalogApiService, REAL_CATALOG } from './catalog-api.service';
import { CatalogStore } from './catalog-store';
import { CHILE_REGIONS, COUNTRIES } from '../data/geography.mock';
import { HABITATS } from '../data/habitats.mock';
import { Bird } from '../models/bird';
import { CatalogFilters, CatalogOptions } from '../models/catalog';
import { filterBirds } from './catalog-filter';

/** Consulta reactiva central; conserva las fichas históricas al cambiar la visibilidad. */
@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly injector = inject(Injector);
  private get store() {
    return this.injector.get(CatalogStore);
  }
  private readonly api = inject(CatalogApiService);
  readonly real = inject(REAL_CATALOG);
  private readonly mode$ = realAuthAllowed(inject(APP_ENVIRONMENT))
    ? toObservable(this.real)
    : of(false);
  private readonly knownReal = signal<readonly Bird[]>([]);
  readonly storageNotice = computed(() =>
    this.real()
      ? this.api.error()
      : this.store.issue() === 'corrupt'
        ? 'Los cambios locales del catálogo están dañados. Se conserva la última vista válida; no sobrescribimos los cambios ni tus referencias personales.'
        : this.store.issue()
          ? 'No pudimos leer los cambios locales del catálogo. Se conserva la última vista válida. Revisa el almacenamiento y reintenta.'
          : '',
  );
  reload(): void {
    if (this.real()) this.api.invalidate();
    else this.store.reload();
  }
  isVisible(id: string): boolean {
    if (this.real())
      return this.knownReal().some((bird) => bird.id === id && bird.status === 'active');
    return this.store
      .entries()
      .some((entry) => entry.bird.id === id && entry.visible && !entry.deleted);
  }
  /** La demo conserva su historial completo; el modo real lista únicamente fichas activas. */
  allBirds(): Observable<readonly Bird[]> {
    return this.mode$.pipe(
      switchMap((real) =>
        real
          ? this.remote({}, true)
          : this.store.entries$.pipe(map((entries) => entries.map((entry) => entry.bird))),
      ),
    );
  }
  search(filters: Partial<CatalogFilters> = {}): Observable<readonly Bird[]> {
    return this.mode$.pipe(
      switchMap((real) =>
        real
          ? this.remote(filters)
          : this.store.entries$.pipe(
              map((entries) =>
                filterBirds(
                  entries
                    .filter((entry) => entry.visible && !entry.deleted)
                    .map((entry) => entry.bird),
                  filters,
                ),
              ),
            ),
      ),
    );
  }

  findById(id: string): Observable<Bird | undefined> {
    return this.mode$.pipe(
      switchMap((real) =>
        real
          ? this.api.updates.pipe(
              switchMap(() => defer(() => this.api.detail(id))),
              tap((bird) => {
                if (bird) this.remember([bird]);
              }),
            )
          : this.store.entries$.pipe(
              map((entries) => entries.find((entry) => entry.bird.id === id)?.bird),
            ),
      ),
    );
  }

  getOptions(): Observable<CatalogOptions> {
    return this.mode$.pipe(
      switchMap((real) =>
        real
          ? this.api.updates.pipe(
              switchMap(() =>
                defer(() => this.api.options()).pipe(
                  catchError(() => of({ countries: [], regions: [], habitats: [], families: [] })),
                ),
              ),
            )
          : this.search().pipe(
              map((birds) => ({
                countries: COUNTRIES,
                regions: CHILE_REGIONS,
                habitats: HABITATS,
                families: [...new Set(birds.map((bird) => bird.family))].sort((a, b) =>
                  a.localeCompare(b),
                ),
              })),
            ),
      ),
    );
  }
  private remember(birds: readonly Bird[]) {
    const ids = new Set(birds.map((bird) => bird.id));
    this.knownReal.update((previous) => [
      ...previous.filter((bird) => !ids.has(bird.id)),
      ...birds,
    ]);
  }
  private remote(
    filters: Partial<CatalogFilters> = {},
    tolerateError = false,
  ): Observable<readonly Bird[]> {
    const query = Object.fromEntries(Object.entries(filters).filter(([, value]) => !!value));
    return this.api.updates.pipe(
      switchMap(() =>
        defer(() => this.api.listAll<Bird>(false, query)).pipe(
          catchError((error) => {
            if (!tolerateError) throw error;
            return of<readonly Bird[]>([]);
          }),
        ),
      ),
      tap((birds) =>
        Object.keys(query).length ? this.remember(birds) : this.knownReal.set(birds),
      ),
    );
  }
}
