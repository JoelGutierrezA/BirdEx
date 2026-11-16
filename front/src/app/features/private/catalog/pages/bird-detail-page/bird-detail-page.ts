import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { BirdImage } from '../../../../../shared/components/bird-image/bird-image';
import { PhotoCredit } from '../../../../../shared/components/photo-credit/photo-credit';
import { Icon } from '../../../../../shared/components/icon/icon';
import { Bird } from '../../../../../shared/catalog/models/bird';
import { CatalogService } from '../../../../../shared/catalog/services/catalog.service';
import { DiscoveryToggle } from '../../../collection/components/discovery-toggle/discovery-toggle';
import { StorageNotice } from '../../../collection/components/storage-notice/storage-notice';
import { SpeciesSightings } from '../../../community/components/species-sightings/species-sightings';
import { SightingSummary } from '../../../sightings/components/sighting-summary/sighting-summary';

interface DetailState {
  bird: Bird | undefined;
  loading: boolean;
  error: boolean;
}

@Component({
  selector: 'app-bird-detail-page',
  imports: [
    RouterLink,
    BirdImage,
    PhotoCredit,
    Icon,
    DiscoveryToggle,
    StorageNotice,
    SightingSummary,
    SpeciesSightings,
  ],
  templateUrl: './bird-detail-page.html',
  styleUrl: './bird-detail-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BirdDetailPage {
  protected readonly catalog = inject(CatalogService);
  private readonly route = inject(ActivatedRoute);
  private readonly title = inject(Title);
  protected readonly state = toSignal(
    this.route.paramMap.pipe(
      switchMap((params) =>
        this.catalog.findById(params.get('id') ?? '').pipe(
          map((bird): DetailState => ({ bird, loading: false, error: false })),
          startWith<DetailState>({ bird: undefined, loading: true, error: false }),
          catchError(() => of<DetailState>({ bird: undefined, loading: false, error: true })),
        ),
      ),
    ),
    { initialValue: { bird: undefined, loading: true, error: false } as DetailState },
  );
  private readonly options = toSignal(this.catalog.getOptions(), {
    initialValue: { countries: [], regions: [], habitats: [], families: [] },
  });
  protected readonly queryParams = toSignal(this.route.queryParams, {
    initialValue: this.route.snapshot.queryParams,
  });
  protected readonly fromMap = computed(() => this.queryParams()['from'] === 'map');
  protected readonly fromCollection = computed(() => this.queryParams()['from'] === 'collection');
  protected readonly backLabel = computed(() =>
    this.fromMap()
      ? 'Volver al mapa'
      : this.fromCollection()
        ? 'Volver a Mi BirdEx'
        : 'Volver al catálogo',
  );
  protected readonly backRoute = computed(() =>
    this.fromMap() ? '/mapa' : this.fromCollection() ? '/mi-birdex' : '/aves',
  );
  protected readonly backParams = computed(() =>
    this.fromMap()
      ? {}
      : this.fromCollection()
        ? { collection: this.queryParams()['collection'], status: this.queryParams()['status'] }
        : this.queryParams(),
  );
  protected readonly habitats = computed(() =>
    this.options().habitats.filter((habitat) => this.state().bird?.habitatIds.includes(habitat.id)),
  );
  protected readonly regions = computed(() =>
    this.options().regions.filter((region) =>
      this.state().bird?.locations.some(
        (location) => location.regionId === region.id && location.countryId === region.countryId,
      ),
    ),
  );
  protected readonly countries = computed(() =>
    this.options()
      .countries.filter((country) =>
        this.state().bird?.locations.some((location) => location.countryId === country.id),
      )
      .map((country) => country.name)
      .join(', '),
  );

  constructor() {
    effect(() => {
      const state = this.state();
      this.title.setTitle(
        state.bird ? `${state.bird.commonName} · BirdEx` : 'Ficha de especie · BirdEx',
      );
    });
  }
}
