import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { CatalogService } from '../../features/catalog/services/catalog.service';
import { BirdImage } from '../../shared/components/bird-image/bird-image';
import { PhotoCredit } from '../../shared/components/photo-credit/photo-credit';
import { Icon } from '../../shared/components/icon/icon';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink, BirdImage, PhotoCredit, Icon],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  private readonly catalog = inject(CatalogService);
  protected readonly birds = toSignal(this.catalog.search(), { initialValue: [] });
  protected readonly featured = computed(() =>
    this.birds().find((bird) => bird.id === 'condor-andino'),
  );
}
