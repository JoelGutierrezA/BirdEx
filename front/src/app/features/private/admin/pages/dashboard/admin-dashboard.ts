import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { AdminCatalogService } from '../../services/admin-catalog.service';
import { AdminDemoService } from '../../services/admin-demo.service';
import { ExplorationService } from '../../../map/services/exploration.service';
@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink],
  styles: [
    `
      h1 {
        display: flex;
        align-items: center;
        gap: 0.75rem;
      }
      .dashboard-icon {
        width: 72px;
        height: 48px;
        flex-shrink: 0;
        object-fit: contain;
      }
      .metrics {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
        gap: 1rem;
        margin-bottom: 2rem;
      }
      .metric strong {
        display: block;
        margin: 0.5rem 0;
        color: var(--color-deep-blue);
        font-family: var(--font-family-display);
        font-size: 2.5rem;
      }
      .metric p {
        font-size: var(--font-size-secondary);
        color: var(--color-text-secondary);
      }
      .quick a {
        text-decoration: none;
        color: var(--color-primary);
      }
      .quick a:hover {
        border-color: var(--color-primary);
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<header class="page-heading">
      <div>
        <h1>
          <img
            class="dashboard-icon"
            src="assets/Iconos/Icono%20Dashboard.png"
            alt=""
            width="1536"
            height="1024"
          />Dashboard
        </h1>
        <p class="muted">Una vista general de BirdEx.</p>
      </div>
    </header>
    <section class="metrics" aria-label="Indicadores administrativos">
      <article class="card metric">
        <p>Especies visibles</p>
        <strong data-testid="admin-species-total">{{ catalog.visibleCount() }}</strong>
      </article>
      <article class="card metric">
        <p>Usuarios</p>
        <strong data-testid="admin-users-total">{{ demo.users.length }}</strong>
      </article>
      <article class="card metric">
        <p>Avistamientos públicos</p>
        <strong data-testid="admin-sightings-total">{{ demo.sightings().length }}</strong>
      </article>
      <article class="card metric">
        <p>Ubicaciones</p>
        <strong data-testid="admin-locations-total">{{ locations().length }}</strong>
      </article>
      <article class="card metric">
        <p>Pendientes de revisión</p>
        <strong data-testid="admin-pending-total">{{ demo.pending() }}</strong>
      </article>
    </section>
    <h2>Administrar BirdEx</h2>
    <section class="grid quick">
      <a class="card" routerLink="/admin/aves"
        ><h3>Catálogo de aves</h3>
        <p>Crear, editar y gestionar visibilidad.</p></a
      ><a class="card" routerLink="/admin/usuarios"
        ><h3>Usuarios</h3>
        <p>Consultar perfiles y sus indicadores.</p></a
      ><a class="card" routerLink="/admin/avistamientos"
        ><h3>Revisar avistamientos</h3>
        <p>Gestionar estados de revisión.</p></a
      ><a class="card" routerLink="/admin/ubicaciones"
        ><h3>Explorar ubicaciones</h3>
        <p>Buscar lugares y verlos en el mapa.</p></a
      >
    </section>`,
})
export class AdminDashboard {
  protected readonly catalog = inject(AdminCatalogService);
  protected readonly demo = inject(AdminDemoService);
  protected readonly locations = toSignal(inject(ExplorationService).getLocations(), {
    initialValue: [],
  });
}
