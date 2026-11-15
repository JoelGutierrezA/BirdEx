import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SightingsService } from '../../services/sightings.service';
import { Icon } from '../../../../../shared/components/icon/icon';
@Component({
  selector: 'app-sighting-count',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<a routerLink="/mis-avistamientos" [queryParams]="{ species: birdId() }"
    ><app-icon name="binoculars" />{{ sightings.count(birdId()) }}
    {{ sightings.count(birdId()) === 1 ? 'avistamiento' : 'avistamientos' }}</a
  >`,
  styles: `
    a {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      min-height: 36px;
      padding: 0.15rem;
      font-size: var(--font-size-secondary);
    }
  `,
})
export class SightingCount {
  readonly birdId = input.required<string>();
  protected readonly sightings = inject(SightingsService);
}
