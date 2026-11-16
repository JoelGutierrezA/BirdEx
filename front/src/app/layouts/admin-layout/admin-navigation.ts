import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Icon } from '../../shared/components/icon/icon';
@Component({
  selector: 'app-admin-navigation',
  imports: [RouterLink, RouterLinkActive, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nav [attr.aria-label]="label()">
      @for (item of items; track item.path) {
        <a
          [routerLink]="item.path"
          routerLinkActive="active"
          [routerLinkActiveOptions]="{ exact: item.path === '/admin/dashboard' }"
          ariaCurrentWhenActive="page"
          (click)="navigate.emit()"
        >
          @if (item.path === '/admin/dashboard') {
            <img
              class="dashboard-icon"
              src="assets/Iconos/Icono%20Dashboard.png"
              alt=""
              width="1536"
              height="1024"
            />
          } @else {
            <app-icon [name]="item.icon" />
          }
          {{ item.label }}</a
        >
      }
    </nav>
    <div class="other-actions">
      <button type="button" (click)="exitRequested.emit()">
        <img src="assets/Iconos/Icono%20Salir.png" alt="" width="1254" height="1254" />Cerrar sesión
      </button>
    </div>`,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1;
      gap: 2rem;
    }
    nav {
      display: grid;
      gap: 0.4rem;
    }
    a,
    button {
      display: flex;
      align-items: center;
      gap: 0.7rem;
      min-height: 48px;
      border: 1px solid transparent;
      border-radius: 8px;
      padding: 0.65rem 0.8rem;
      color: var(--color-text-secondary);
      background: transparent;
      text-decoration: none;
      font-size: var(--font-size-nav);
      text-align: left;
    }
    a:hover,
    button:hover {
      background: var(--color-secondary-soft);
    }
    a.active {
      border-color: var(--color-primary);
      background: var(--color-primary-soft);
      color: var(--color-primary);
      font-weight: 600;
    }
    .other-actions {
      display: grid;
      gap: 0.6rem;
      margin-top: auto;
    }
    button {
      width: 100%;
      border-color: var(--color-control-border);
      color: var(--color-primary);
    }
    img {
      width: 28px;
      height: 28px;
      object-fit: contain;
    }
    .dashboard-icon {
      width: 36px;
      height: 24px;
      flex-shrink: 0;
    }
  `,
})
export class AdminNavigation {
  readonly label = input('Navegación administrativa');
  readonly navigate = output<void>();
  readonly exitRequested = output<void>();
  protected readonly items = [
    { path: '/admin/dashboard', label: 'Dashboard', icon: 'collection' },
    { path: '/admin/aves', label: 'Catálogo de aves', icon: 'book' },
    { path: '/admin/usuarios', label: 'Usuarios', icon: 'binoculars' },
    { path: '/admin/avistamientos', label: 'Avistamientos', icon: 'camera' },
    { path: '/admin/ubicaciones', label: 'Ubicaciones', icon: 'map' },
  ] as const;
}
