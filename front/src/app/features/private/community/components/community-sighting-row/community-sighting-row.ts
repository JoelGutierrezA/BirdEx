import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BirdImage } from '../../../../../shared/components/bird-image/bird-image';
import { observationDateLabel } from '../../../sightings/models/sighting-validation';
import { CommunityFeedSighting } from '../../models/community';
@Component({
  selector: 'app-community-sighting-row',
  imports: [RouterLink, BirdImage],
  template: `<article [class.selected]="selected()">
    <button
      type="button"
      class="select-row"
      [attr.aria-pressed]="selected()"
      [attr.aria-label]="
        'Seleccionar ' +
        record().bird.commonName +
        ', ' +
        record().observer.name +
        ', ' +
        dateLabel(record().observedOn)
      "
      (click)="selectRecord.emit()"
    >
      <span class="visually-hidden">{{
        selected() ? 'Avistamiento seleccionado' : 'Seleccionar avistamiento'
      }}</span>
    </button>
    <div class="thumbnail">
      <app-bird-image [photo]="photo()" [name]="record().bird.commonName" />
    </div>
    <div class="row-copy">
      <h3>
        <a [routerLink]="['/aves', record().bird.id]">{{ record().bird.commonName }}</a>
      </h3>
      <p>
        <a [routerLink]="['/observadores', record().observer.id]">{{ record().observer.name }}</a>
      </p>
      <p>
        <time [attr.datetime]="record().observedOn">{{ dateLabel(record().observedOn) }}</time>
      </p>
      <p>
        {{ record().location ? 'Ubicación aproximada' : 'Ubicación protegida'
        }}{{ selected() ? ' · Seleccionado' : '' }}
      </p>
      <button type="button" class="detail-button" (click)="openDetail($event)">
        Ver detalle<span class="visually-hidden">
          de {{ record().bird.commonName }}, {{ dateLabel(record().observedOn) }}</span
        >
      </button>
    </div>
  </article>`,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    article {
      position: relative;
      display: grid;
      grid-template-columns: 72px minmax(0, 1fr);
      gap: 0.8rem;
      padding: 0.9rem;
      border: 2px solid var(--color-border);
      border-radius: 10px;
      background: var(--color-surface);
    }
    article.selected {
      border-color: var(--color-primary);
      background: var(--color-primary-soft);
    }
    .select-row {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      border: 0;
      border-radius: 8px;
      background: transparent;
      cursor: pointer;
      z-index: 1;
    }
    .select-row:focus-visible {
      outline: 3px solid #20b8b0;
      outline-offset: 3px;
    }
    .thumbnail {
      height: 72px;
      overflow: hidden;
      border-radius: 7px;
    }
    .row-copy {
      min-width: 0;
    }
    h3 {
      margin: 0 0 0.3rem;
      font-size: var(--font-size-subtitle);
      overflow-wrap: anywhere;
    }
    p {
      margin: 0.2rem 0;
      font-size: var(--font-size-secondary);
      color: var(--color-text-secondary);
      overflow-wrap: anywhere;
    }
    a,
    .detail-button {
      position: relative;
      z-index: 2;
      color: var(--color-primary);
    }
    a:focus-visible,
    .detail-button:focus-visible {
      outline: 3px solid #20b8b0;
      outline-offset: 3px;
    }
    .detail-button {
      min-height: 44px;
      margin-top: 0.35rem;
      padding: 0.4rem 0.7rem;
      border: 1px solid var(--color-primary);
      border-radius: 6px;
      background: var(--color-surface);
      font: inherit;
      cursor: pointer;
    }
    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    @media (max-width: 380px) {
      article {
        grid-template-columns: 56px minmax(0, 1fr);
        gap: 0.6rem;
        padding: 0.7rem;
      }
      .thumbnail {
        height: 56px;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommunitySightingRow {
  readonly record = input.required<CommunityFeedSighting>();
  readonly selected = input(false);
  readonly selectRecord = output<void>();
  readonly detail = output<HTMLElement>();
  protected readonly dateLabel = observationDateLabel;
  protected readonly photo = computed(
    () => this.record().referencePhoto ?? this.record().bird.photo,
  );
  protected openDetail(event: Event): void {
    this.detail.emit(event.currentTarget as HTMLElement);
  }
}
