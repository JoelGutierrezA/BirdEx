import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { Icon } from '../../shared/components/icon/icon';

@Component({
  selector: 'app-coming-soon-page',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="container">
    <section class="empty-state provisional">
      <app-icon name="binoculars" /><span class="soon-tag">Próximamente</span>
      <h1>{{ content().title }}</h1>
      <p>{{ content().message }}</p>
      <p>Mientras tanto, hay todo un catálogo por descubrir.</p>
      <a routerLink="/aves" class="button button-primary"
        >Explorar aves de Chile <app-icon name="arrow"
      /></a>
      <a routerLink="/" class="text-button">Volver al inicio</a>
    </section>
  </div>`,
  styles:
    '.provisional { min-height: 65svh; background: transparent; border: 0; } .provisional > .text-button { margin-top: 1rem; } h1 { margin-top: 1.5rem; }',
})
export class ComingSoonPage {
  private readonly route = inject(ActivatedRoute);
  protected readonly content = toSignal(
    this.route.data.pipe(
      map((data) => ({
        title: data['feature'] as string,
        message: data['message'] as string,
      })),
    ),
    { initialValue: { title: 'Próximamente', message: '' } },
  );
}
