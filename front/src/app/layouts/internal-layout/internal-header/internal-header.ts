import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../../shared/components/icon/icon';
import { NavigationContext } from '../navigation-context';
@Component({
  selector: 'app-internal-header',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<header>
    <div class="header-inner">
      <a routerLink="/home" class="mobile-brand" aria-label="BirdEx, Home"
        ><img src="assets/Logo%20BirdEx%20S.png" alt="BirdEx" width="2170" height="725"
      /></a>
      <p class="section-name">{{ context.section()?.label ?? 'BirdEx' }}</p>
      <span class="demo-chip">Demo local</span>
      <button
        type="button"
        class="mobile-logout"
        [disabled]="busy()"
        aria-label="Salir de la demo"
        (click)="exitRequested.emit()"
      >
        <app-icon name="logout" />Salir
      </button>
    </div>
  </header>`,
  styles: `
    :host {
      display: block;
      position: sticky;
      top: 0;
      z-index: 20;
    }
    header {
      border-bottom: 1px solid var(--color-border);
      background: var(--color-background);
    }
    .header-inner {
      display: flex;
      align-items: center;
      gap: 1rem;
      min-height: var(--internal-header-height);
      padding-inline: 2rem;
    }
    .section-name {
      margin: 0;
      color: var(--color-deep-blue);
      font-weight: var(--font-weight-medium);
    }
    .demo-chip {
      margin-left: auto;
      border-radius: 5px;
      padding: 0.25rem 0.6rem;
      color: var(--color-deep-blue);
      background: var(--color-warning-soft);
      font-size: var(--font-size-label);
    }
    .mobile-brand,
    .mobile-logout {
      display: none;
    }
    img {
      display: block;
      width: 150px;
      max-width: 100%;
      height: auto;
    }
    @media (max-width: 1023px) {
      .header-inner {
        padding: env(safe-area-inset-top) 1.1rem 0;
      }
      .section-name,
      .demo-chip {
        display: none;
      }
      .mobile-brand {
        display: inline-flex;
        align-items: center;
      }
      .mobile-logout {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        margin-left: auto;
        min-height: 44px;
        padding: 0.5rem 0.65rem;
        border: 1px solid var(--color-control-border);
        border-radius: 7px;
        color: var(--color-primary);
        background: var(--color-surface);
        font-size: var(--font-size-secondary);
      }
    }
  `,
})
export class InternalHeader {
  readonly busy = input(false);
  readonly exitRequested = output<void>();
  protected readonly context = inject(NavigationContext);
}
