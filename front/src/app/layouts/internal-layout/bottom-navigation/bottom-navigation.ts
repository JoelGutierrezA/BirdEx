import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NavigationLinks } from '../navigation-links/navigation-links';
@Component({
  selector: 'app-bottom-navigation',
  imports: [NavigationLinks],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<app-navigation-links mode="bottom" />',
  styles: `
    :host {
      display: none;
    }
    @media (max-width: 1023px) {
      :host {
        display: block;
        position: fixed;
        z-index: 40;
        bottom: calc(10px + env(safe-area-inset-bottom));
        left: calc(16px + env(safe-area-inset-left));
        right: calc(16px + env(safe-area-inset-right));
        max-width: 25rem;
        margin-inline: auto;
      }
    }
  `,
})
export class BottomNavigation {}
