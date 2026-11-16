import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NavigationLinks } from '../navigation-links/navigation-links';
@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, NavigationLinks],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<aside class="sidebar">
    <div class="sidebar-inner">
      <a routerLink="/home" class="brand" aria-label="BirdEx, Home"
        ><img src="assets/Logo%20BirdEx%20S.png" alt="BirdEx" width="2170" height="725"
      /></a>
      <p class="space-label">Tu espacio para explorar</p>
      <app-navigation-links />
      <div class="sidebar-bottom">
        <nav aria-label="Opciones de cuenta">
          <a
            class="settings-link"
            routerLink="/configuracion"
            routerLinkActive="active"
            ariaCurrentWhenActive="page"
          >
            <img
              class="settings-icon"
              src="assets/Iconos/Icono%20Configuracion.png"
              alt=""
              width="1254"
              height="1254"
            />
            Configuración
          </a>
        </nav>
        <button
          type="button"
          class="logout-button"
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
    </div>
  </aside>`,
  styles: `
    :host {
      display: block;
      position: fixed;
      inset: 0 auto 0 0;
      z-index: 30;
      width: var(--internal-sidebar-width);
    }
    aside {
      height: 100%;
      overflow-y: auto;
      border-right: 1px solid var(--color-border);
      background: var(--color-surface);
    }
    .sidebar-inner {
      min-height: 100%;
      display: flex;
      flex-direction: column;
      padding: 1.6rem 1.2rem;
    }
    .brand {
      display: inline-flex;
      min-height: 60px;
      align-items: center;
      padding: 0.3rem;
    }
    img {
      display: block;
      width: 184px;
      max-width: 100%;
      height: auto;
    }
    .space-label {
      margin: 1.2rem 0.5rem 1rem;
      color: var(--color-text-secondary);
      font-size: var(--font-size-label);
    }
    .sidebar-bottom {
      margin-top: auto;
      padding-top: 2rem;
    }
    .settings-link {
      display: flex;
      align-items: center;
      gap: 0.7rem;
      min-height: 50px;
      margin-bottom: 1rem;
      padding: 0.5rem;
      border: 1px solid transparent;
      border-radius: 8px;
      color: var(--color-text-secondary);
      font-size: var(--font-size-nav);
      text-decoration: none;
    }
    .settings-link:hover {
      background: var(--color-secondary-soft);
    }
    .settings-link.active {
      border-color: var(--color-primary);
      color: var(--color-primary);
      background: var(--color-primary-soft);
    }
    .settings-icon {
      width: 36px;
      height: 36px;
      object-fit: contain;
    }
    .logout-icon {
      width: 28px;
      height: 28px;
      object-fit: contain;
      flex-shrink: 0;
    }
    button {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.65rem;
      width: 100%;
      min-height: 46px;
      border: 1px solid var(--color-control-border);
      border-radius: 7px;
      padding: 0.7rem;
      color: var(--color-primary);
      background: var(--color-surface);
      font-size: var(--font-size-button);
    }
    button:hover {
      background: var(--color-secondary-soft);
    }
    @media (max-width: 1023px) {
      :host {
        display: none;
      }
    }
  `,
})
export class Sidebar {
  readonly busy = input(false);
  readonly exitRequested = output<void>();
}
