import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AdminBirdForm } from '../../components/bird-form/admin-bird-form';
import { AdminCatalogService } from '../../services/admin-catalog.service';
@Component({
  selector: 'app-admin-bird-editor',
  imports: [RouterLink, AdminBirdForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<a class="back" routerLink="/admin/aves">Volver al catálogo administrativo</a>
    <header class="page-heading">
      <div>
        <h1>{{ id() ? 'Editar especie' : 'Crear especie' }}</h1>
        <p class="muted">Los campos con * son obligatorios.</p>
      </div>
    </header>
    @if (catalog.loading()) {
      <p role="status">Cargando catálogo…</p>
    } @else if (catalog.error()) {
      <p role="alert">{{ catalog.error() }}</p>
      <button class="action" (click)="catalog.reload()">Reintentar</button>
    } @else if (id() && !entry()) {
      <section class="card">
        <h2>Especie no disponible</h2>
        <p>Puede haberse retirado del catálogo.</p>
      </section>
    } @else {
      <app-admin-bird-form [entry]="entry()" (saved)="saved($event)" (cancelled)="cancel()" />
    }`,
})
export class AdminBirdEditor {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly catalog = inject(AdminCatalogService);
  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  protected readonly id = computed(() => this.params().get('id'));
  protected readonly entry = computed(
    () => this.catalog.entries().find((entry) => entry.bird.id === this.id()) ?? null,
  );
  protected async saved(id: string): Promise<void> {
    await this.router.navigate(['/admin/aves', id]);
  }
  protected async cancel(): Promise<void> {
    await this.router.navigate(this.id() ? ['/admin/aves', this.id()] : ['/admin/aves']);
  }
}
