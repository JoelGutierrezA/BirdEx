import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Bird, Habitat } from '../../../../../shared/catalog/models/bird';
import { Region } from '../../../../../shared/models/geography';
import { BirdImage } from '../../../../../shared/components/bird-image/bird-image';
import { PhotoCredit } from '../../../../../shared/components/photo-credit/photo-credit';
import { Icon } from '../../../../../shared/components/icon/icon';

@Component({
  selector: 'app-map-results',
  imports: [RouterLink, BirdImage, PhotoCredit, Icon],
  templateUrl: './map-results.html',
  styleUrl: './map-results.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapResults {
  readonly birds = input<readonly Bird[]>([]);
  readonly habitats = input<readonly Habitat[]>([]);
  readonly regions = input<readonly Region[]>([]);
  readonly regionId = input<string | undefined>();
  readonly loading = input(false);
  readonly unavailableZone = input(false);

  protected habitatName(bird: Bird): string {
    return (
      this.habitats().find((habitat) => habitat.id === bird.habitatIds[0])?.name ??
      'Hábitat por documentar'
    );
  }

  protected regionName(bird: Bird): string {
    const id = this.regionId() ?? bird.locations[0]?.regionId;
    return this.regions().find((region) => region.id === id)?.shortName ?? 'Chile';
  }
}
