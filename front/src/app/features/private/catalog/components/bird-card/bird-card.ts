import { ChangeDetectionStrategy, Component, computed, input, inject } from '@angular/core';
import { REAL_CATALOG } from '../../../../../shared/catalog/services/catalog-api.service';
import { Params, RouterLink } from '@angular/router';
import { Region } from '../../../../../shared/models/geography';
import { BirdImage } from '../../../../../shared/components/bird-image/bird-image';
import { PhotoCredit } from '../../../../../shared/components/photo-credit/photo-credit';
import { Icon } from '../../../../../shared/components/icon/icon';
import { Bird, Habitat } from '../../../../../shared/catalog/models/bird';
import { DiscoveryStatus } from '../../../collection/components/discovery-status/discovery-status';

@Component({
  selector: 'app-bird-card',
  imports: [RouterLink, BirdImage, PhotoCredit, Icon, DiscoveryStatus],
  templateUrl: './bird-card.html',
  styleUrl: './bird-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BirdCard {
  protected readonly real = inject(REAL_CATALOG);
  readonly bird = input.required<Bird>();
  readonly priority = input(false);
  readonly habitats = input<readonly Habitat[]>([]);
  readonly regions = input<readonly Region[]>([]);
  readonly queryParams = input<Params>({});
  protected readonly habitat = computed(
    () =>
      this.habitats().find((h) => h.id === this.bird().habitatIds[0])?.name ??
      'Hábitat por documentar',
  );
  protected readonly regionNames = computed(() =>
    this.regions()
      .filter((region) => this.bird().locations.some((location) => location.regionId === region.id))
      .map((region) => region.shortName),
  );
}
