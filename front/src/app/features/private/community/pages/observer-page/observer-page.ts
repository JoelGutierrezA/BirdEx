import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { combineLatest, switchMap, startWith } from 'rxjs';
import { BirdImage } from '../../../../../shared/components/bird-image/bird-image';
import { PhotoCredit } from '../../../../../shared/components/photo-credit/photo-credit';
import { CommunityProfile } from '../../models/community';
import { CommunityService } from '../../services/community.service';
import { observationDateLabel } from '../../../sightings/models/sighting-validation';

@Component({
  selector: 'app-observer-page',
  imports: [RouterLink, BirdImage, PhotoCredit],
  templateUrl: './observer-page.html',
  styleUrl: './observer-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObserverPage {
  private readonly route = inject(ActivatedRoute);
  private readonly community = inject(CommunityService);
  protected readonly preview = toSignal(this.route.data, {
    initialValue: this.route.snapshot.data,
  });
  protected readonly profile = toSignal(
    combineLatest([this.route.paramMap, this.route.data]).pipe(
      switchMap(([params, data]) =>
        (data['preview']
          ? this.community.preview()
          : this.community.profile(params.get('id') ?? '')
        ).pipe(startWith({ state: 'loading' } as CommunityProfile)),
      ),
    ),
    { initialValue: { state: 'loading' } as CommunityProfile },
  );
  protected readonly observers = toSignal(this.community.observers());
  protected readonly dateLabel = observationDateLabel;
}
