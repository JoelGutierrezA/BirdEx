import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Icon } from '../../../shared/components/icon/icon';
import { NavigationLinks } from '../navigation-links/navigation-links';
@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, Icon, NavigationLinks],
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
              src="assets/Iconos/Icono%20Configuraci%C3%B3n.png"
              alt=""
              width="1254"
              height="1254"
            />
            Configuración
          </a>
        </nav>
        <span class="demo-tag">Demostración</span>
        <p>Sin cuentas reales. Tus datos siguen en este navegador.</p>
        <button
          type="button"
          class="logout-button"
          [disabled]="busy()"
          (click)="exitRequested.emit()"
        >
          <app-icon name="logout" />Salir de la demo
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
    .sidebar-bottom p {
      margin: 0.65rem 0.3rem;
      color: var(--color-text-secondary);
      font-size: var(--font-size-label);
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
    .demo-tag {
      display: inline-block;
      border-radius: 5px;
      padding: 0.25rem 0.55rem;
      background: var(--color-warning-soft);
      color: var(--color-deep-blue);
      font-size: var(--font-size-label);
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
