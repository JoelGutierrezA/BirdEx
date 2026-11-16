import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BirdImage } from '../../../../../shared/components/bird-image/bird-image';
import { PhotoCredit } from '../../../../../shared/components/photo-credit/photo-credit';
import { observationDateLabel } from '../../../sightings/models/sighting-validation';
import { CommunityFeedSighting } from '../../models/community';

@Component({
  selector: 'app-community-sighting-card',
  imports: [RouterLink, BirdImage, PhotoCredit],
  templateUrl: './community-sighting-card.html',
  styleUrl: './community-sighting-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommunitySightingCard {
  readonly detailAvailable = input(false);
  readonly detail = output<HTMLElement>();
  protected openDetail(event: Event): void {
    this.detail.emit(event.currentTarget as HTMLElement);
  }
  readonly selectable = input(false);
  readonly selected = input(false);
  readonly selectSighting = output<void>();
  readonly explorer = input(false);
  readonly sighting = input.required<CommunityFeedSighting>();
  protected readonly photo = computed(
    () => this.sighting().referencePhoto ?? this.sighting().bird.photo,
  );
  protected readonly dateLabel = observationDateLabel;
}
