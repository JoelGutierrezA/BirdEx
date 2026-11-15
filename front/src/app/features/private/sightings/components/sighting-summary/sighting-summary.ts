import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../../../../shared/components/icon/icon';
import { SightingsService } from '../../services/sightings.service';
import { SightingStorageNotice } from '../storage-notice/sighting-storage-notice';
@Component({
  selector: 'app-sighting-summary',
  imports: [RouterLink, Icon, SightingStorageNotice],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section aria-label="Avistamientos personales">
    <div class="summary-heading">
      <h2>Mis avistamientos</h2>
      <strong class="count">{{ total() }}</strong>
    </div>
    <p>
      {{
        total()
          ? 'Cada encuentro tiene su propia historia. Revisa tus registros personales.'
          : 'Aún no tienes avistamientos en esta selección. Puedes empezar solo con la especie y la fecha.'
      }}
    </p>
    <div class="actions">
      @if (allowNew()) {
        <a
          routerLink="/avistamientos/nuevo"
          [queryParams]="birdId() ? { species: birdId() } : {}"
          class="button button-primary"
          ><app-icon name="binoculars" />Registrar avistamiento</a
        >
      }
      <a routerLink="/mis-avistamientos" [queryParams]="birdId() ? { species: birdId() } : {}"
        >Ver historial</a
      >
    </div>
    <app-sighting-storage-notice />
  </section>`,
  styles: `
    :host {
      display: block;
      margin-top: 1.5rem;
    }
    section {
      padding: 1.4rem;
      border: 1px solid var(--color-border);
      border-radius: 12px;
      background: var(--color-surface);
    }
    .summary-heading {
      display: flex;
      gap: 1rem;
      align-items: center;
    }
    h2 {
      margin: 0;
      font-size: var(--font-size-h3);
    }
    .count {
      border-radius: 6px;
      padding: 0.15rem 0.65rem;
      color: var(--color-deep-blue);
      background: var(--color-warning-soft);
      font-family: var(--font-family-display);
      font-size: var(--font-size-h3);
    }
    p {
      color: var(--color-text-secondary);
      font-size: var(--font-size-secondary);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 1rem;
      align-items: center;
    }
    .button {
      gap: 0.5rem;
    }
    .actions > a:not(.button) {
      font-size: var(--font-size-secondary);
    }
  `,
})
export class SightingSummary {
  readonly birdId = input<string>();
  readonly allowNew = input(true);
  protected readonly sightings = inject(SightingsService);
  protected readonly total = computed(() =>
    this.birdId() ? this.sightings.count(this.birdId()!) : this.sightings.records().length,
  );
}
