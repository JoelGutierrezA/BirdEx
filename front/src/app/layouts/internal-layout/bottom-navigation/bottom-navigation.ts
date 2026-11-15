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
        inset: auto 0 0;
        min-height: var(--internal-bottom-nav-height);
        border-top: 1px solid var(--color-control-border);
        padding: 7px max(4px, env(safe-area-inset-right)) calc(7px + env(safe-area-inset-bottom))
          max(4px, env(safe-area-inset-left));
        background: var(--color-surface);
      }
    }
  `,
})
export class BottomNavigation {}
