import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NavigationContext } from '../navigation-context';
import { Icon } from '../../../shared/components/icon/icon';
@Component({
  selector: 'app-internal-header',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<header>
    <div class="header-inner">
      <button
        type="button"
        class="sidebar-toggle"
        aria-controls="desktop-sidebar"
        [attr.aria-expanded]="!sidebarHidden()"
        [attr.aria-label]="sidebarHidden() ? 'Mostrar menú lateral' : 'Ocultar menú lateral'"
        [title]="sidebarHidden() ? 'Mostrar menú lateral' : 'Ocultar menú lateral'"
        (click)="sidebarToggle.emit()"
      >
        <app-icon name="menu" />
      </button>
      <a routerLink="/home" class="mobile-brand" aria-label="BirdEx, Home"
        ><img src="assets/Logo%20BirdEx%20S.png" alt="BirdEx" width="2170" height="725"
      /></a>
      <p class="section-name">{{ context.section()?.label ?? 'BirdEx' }}</p>
      <button
        type="button"
        class="mobile-logout"
        [disabled]="busy()"
        (click)="exitRequested.emit()"
      >
        <img
          class="logout-icon"
          src="assets/Iconos/Icono%20Salir.png"
          alt=""
          width="1254"
          height="1254"
        />Cerrar sesión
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
    .sidebar-toggle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: 44px;
      height: 44px;
      padding: 0.5rem;
      border: 1px solid var(--color-control-border);
      border-radius: 7px;
      color: var(--color-primary);
      background: var(--color-surface);
    }
    .sidebar-toggle:hover {
      background: var(--color-secondary-soft);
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
    .logout-icon {
      width: 28px;
      height: 28px;
      object-fit: contain;
      flex-shrink: 0;
    }
    @media (max-width: 1023px) {
      .header-inner {
        padding: env(safe-area-inset-top) 1.1rem 0;
      }
      .section-name,
      .sidebar-toggle {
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
  readonly sidebarHidden = input(false);
  readonly sidebarToggle = output<void>();
  readonly exitRequested = output<void>();
  protected readonly context = inject(NavigationContext);
}
