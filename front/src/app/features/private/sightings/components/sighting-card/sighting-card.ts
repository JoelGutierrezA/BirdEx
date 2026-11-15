import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PersonalSighting } from '../../models/sighting';
import { observationDateLabel } from '../../models/sighting-validation';
import { SightingsService } from '../../services/sightings.service';
import { SightingPhoto } from '../sighting-photo/sighting-photo';
import { Icon } from '../../../../../shared/components/icon/icon';

@Component({
  selector: 'app-sighting-card',
  imports: [RouterLink, SightingPhoto, Icon],
  template: `<article>
    <app-sighting-photo
      [photoId]="record().photoId"
      [name]="sightings.birdName(record().birdId)"
      [thumbnail]="true"
      [retryAllowed]="false"
    />
    <div class="card-body">
      <time [attr.datetime]="record().observedOn">{{ dateLabel(record().observedOn) }}</time>
      <h2>
        <a [routerLink]="['/mis-avistamientos', record().id]">{{
          sightings.birdName(record().birdId)
        }}</a>
      </h2>
      <p class="place">
        <app-icon name="pin" />{{
          record().location
            ? record().location!.name ||
              record().location!.latitude.toFixed(5) +
                ', ' +
                record().location!.longitude.toFixed(5)
            : 'Sin ubicación'
        }}
      </p>
      @if (record().comments) {
        <p class="comment">
          {{ record().comments.slice(0, 160) }}{{ record().comments.length > 160 ? '…' : '' }}
        </p>
      }
      <div class="actions">
        <a [routerLink]="['/mis-avistamientos', record().id]">Ver detalle</a
        ><a [routerLink]="['/mis-avistamientos', record().id, 'editar']">Editar</a>
        <button
          type="button"
          class="text-button"
          [disabled]="!sightings.writable()"
          [attr.aria-label]="
            'Eliminar avistamiento de ' +
            sightings.birdName(record().birdId) +
            ' del ' +
            dateLabel(record().observedOn)
          "
          (click)="remove.emit(record())"
        >
          Eliminar
        </button>
      </div>
    </div>
  </article>`,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    article {
      height: 100%;
      overflow: hidden;
      border: 1px solid var(--color-border);
      border-radius: 12px;
      background: var(--color-surface);
      display: flex;
      flex-direction: column;
    }
    app-sighting-photo {
      border-radius: 0;
    }
    .card-body {
      display: flex;
      flex: 1;
      flex-direction: column;
      padding: 1.25rem;
    }
    time {
      color: var(--color-text-secondary);
      font-size: var(--font-size-label);
    }
    h2 {
      margin: 0.6rem 0;
      font-size: var(--font-size-h3);
    }
    h2 a {
      color: var(--color-deep-blue);
      text-decoration: none;
    }
    h2 a:hover {
      text-decoration: underline;
    }
    .place {
      display: flex;
      align-items: flex-start;
      gap: 0.4rem;
      margin: 0;
      color: var(--color-text-secondary);
      font-size: var(--font-size-secondary);
      overflow-wrap: anywhere;
    }
    .place app-icon {
      color: var(--color-info-text);
      margin-top: 0.2rem;
    }
    .comment {
      color: var(--color-text);
      font-size: var(--font-size-secondary);
      overflow-wrap: anywhere;
      white-space: pre-wrap;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
      margin-top: auto;
      padding-top: 1rem;
      font-size: var(--font-size-secondary);
    }
    .actions a {
      min-height: 36px;
      display: inline-flex;
      align-items: center;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SightingCard {
  readonly record = input.required<PersonalSighting>();
  readonly remove = output<PersonalSighting>();
  protected readonly sightings = inject(SightingsService);
  protected readonly dateLabel = observationDateLabel;
}
