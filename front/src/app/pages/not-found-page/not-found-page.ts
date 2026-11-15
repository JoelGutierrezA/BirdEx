import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../shared/components/icon/icon';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="container">
    <section class="empty-state">
      <app-icon name="feather" />
      <p class="eyebrow">404 · Fuera de ruta</p>
      <h1>Esta página no está en nuestra guía</h1>
      <p>Vuelve al inicio o sigue explorando las aves de Chile.</p>
      <a class="button button-primary" routerLink="/aves"
        >Ir al catálogo <app-icon name="arrow"
      /></a>
      <a routerLink="/" class="text-button">Volver al inicio</a>
    </section>
  </div>`,
  styles: '.empty-state { margin: 3rem 0; } .text-button { margin-top: 1rem; }',
})
export class NotFoundPage {}
