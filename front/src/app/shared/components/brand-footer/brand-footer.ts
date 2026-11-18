import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon/icon';
@Component({
  selector: 'app-brand-footer',
  imports: [RouterLink, Icon],
  templateUrl: './brand-footer.html',
  styleUrl: './brand-footer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandFooter {
  readonly legalLinks = input(false);
}
