import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Params } from '@angular/router';
import { BirdCard } from '../../../catalog/components/bird-card/bird-card';
import { Bird, Habitat } from '../../../catalog/models/bird';
import { Region } from '../../../../shared/models/geography';
import { DiscoveryToggle } from '../discovery-toggle/discovery-toggle';

@Component({
  selector: 'app-collection-bird-card',
  imports: [BirdCard, DiscoveryToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-bird-card
      [bird]="bird()"
      [habitats]="habitats()"
      [regions]="regions()"
      [priority]="priority()"
      [queryParams]="queryParams()"
    />
    <app-discovery-toggle [bird]="bird()" />`,
  styles: `
    :host {
      display: flex;
      min-width: 0;
      flex-direction: column;
      gap: 0.65rem;
    }
    app-bird-card {
      flex: 1;
    }
  `,
})
export class CollectionBirdCard {
  readonly bird = input.required<Bird>();
  readonly habitats = input<readonly Habitat[]>([]);
  readonly regions = input<readonly Region[]>([]);
  readonly priority = input(false);
  readonly queryParams = input<Params>({});
}
