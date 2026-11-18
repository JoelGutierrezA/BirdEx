import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PHOTOS } from '../../../shared/catalog/data/photos.mock';
import { BirdImage } from '../../../shared/components/bird-image/bird-image';
import { PhotoCredit } from '../../../shared/components/photo-credit/photo-credit';
import { SkipToContent } from '../../../shared/directives/skip-to-content';
@Component({
  selector: 'app-landing-page',
  imports: [RouterLink, BirdImage, PhotoCredit, SkipToContent],
  templateUrl: './landing-page.html',
  styleUrl: './landing-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingPage {
  protected readonly chucao = PHOTOS['chucao'];
  protected readonly sieteColores = PHOTOS['siete-colores'];
}
