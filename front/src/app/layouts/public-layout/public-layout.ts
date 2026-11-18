import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PublicHeader } from './public-header/public-header';
import { BrandFooter } from '../../shared/components/brand-footer/brand-footer';

@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, BrandFooter, PublicHeader],
  template: `<app-public-header />
    <div class="public-content"><router-outlet /></div>
    <app-brand-footer [legalLinks]="true" />`,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100svh;
    }
    .public-content {
      flex: 1;
      min-width: 0;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicLayout {}
