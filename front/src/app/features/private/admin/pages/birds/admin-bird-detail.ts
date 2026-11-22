import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminCatalogService } from '../../services/admin-catalog.service';
import { CHILE_REGIONS } from '../../../../../shared/catalog/data/geography.mock';
import { HABITATS } from '../../../../../shared/catalog/data/habitats.mock';
import { BirdImage } from '../../../../../shared/components/bird-image/bird-image';
import { PhotoCredit } from '../../../../../shared/components/photo-credit/photo-credit';
@Component({
  selector: 'app-admin-bird-detail',
  imports: [RouterLink, BirdImage, PhotoCredit],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .photo {
      height: 300px;
      overflow: hidden;
      border-radius: 10px;
    }
    figure {
      margin: 0;
    }
    figcaption {
      margin-top: 0.6rem;
    }
    h1 {
      overflow-wrap: anywhere;
    }
  `,
  template: `<a class="back" routerLink="/admin/aves">Volver al catálogo administrativo</a>
    @if (catalog.loading()) {
      <p role="status">Cargando catálogo…</p>
    } @else if (catalog.error()) {
      <p role="alert">{{ catalog.error() }}</p>
      <button class="action" (click)="catalog.reload()">Reintentar</button>
    } @else if (entry(); as entry) {
      <header class="page-heading">
        <div>
          <h1>{{ entry.bird.commonName }}</h1>
          <p class="muted">
            <i>{{ entry.bird.scientificName }}</i>
          </p>
        </div>
        <a class="action primary" [routerLink]="['/admin/aves', entry.bird.id, 'editar']"
          >Editar especie</a
        >
      </header>
      <div class="grid">
        <figure class="card">
          <div class="photo">
            <app-bird-image [photo]="entry.bird.photo" [name]="entry.bird.commonName" />
          </div>
          <figcaption><app-photo-credit [photo]="entry.bird.photo" [full]="true" /></figcaption>
        </figure>
        <section class="card">
          <span class="badge">{{
            entry.visible ? 'Visible en BirdEx' : 'Fuera del catálogo visible'
          }}</span>
          <dl>
            <dt>Identificador</dt>
            <dd>{{ entry.bird.id }}</dd>
            <dt>Origen</dt>
            <dd>
              {{ entry.original ? 'Especie original' : 'Especie añadida' }}
            </dd>
            <dt>Familia</dt>
            <dd>{{ entry.bird.family }}</dd>
            <dt>Hábitats</dt>
            <dd>{{ habitats() }}</dd>
            <dt>Regiones asociadas</dt>
            <dd>{{ regions() }}</dd>
          </dl>
        </section>
      </div>
      <section class="card" style="margin-top:1.25rem">
        <h2>Descripción</h2>
        <p class="wrap">{{ entry.bird.description }}</p>
      </section>
    } @else {
      <section class="card">
        <h1>Especie no disponible</h1>
        <p>Esta especie no está en la administración activa.</p>
      </section>
    }`,
})
export class AdminBirdDetail {
  private readonly route = inject(ActivatedRoute);
  protected readonly catalog = inject(AdminCatalogService);
  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  protected readonly entry = computed(() =>
    this.catalog.entries().find((entry) => entry.bird.id === this.params().get('id')),
  );
  protected readonly habitats = computed(() =>
    (this.catalog.real() ? this.catalog.options().habitats : HABITATS)
      .filter((h) => this.entry()?.bird.habitatIds.includes(h.id))
      .map((h) => h.name)
      .join(', '),
  );
  protected readonly regions = computed(() =>
    (this.catalog.real() ? this.catalog.options().regions : CHILE_REGIONS)
      .filter((r) => this.entry()?.bird.locations.some((p) => p.regionId === r.id))
      .map((r) => r.name)
      .join(', '),
  );
}
