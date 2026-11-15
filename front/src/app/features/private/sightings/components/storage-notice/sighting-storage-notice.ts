import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Icon } from '../../../../../shared/components/icon/icon';
import { SightingsService } from '../../services/sightings.service';

@Component({
  selector: 'app-sighting-storage-notice',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (sightings.issue() || sightings.cleanupPending() || error()) {
    <div class="notice" role="status">
      <app-icon name="info" />
      <div>
        @if (sightings.issue() === 'invalid') {
          <p>
            Hay datos de avistamientos dañados. Mostramos los registros válidos y no sobrescribimos
            el historial ni borramos fotos automáticamente.
          </p>
          <button
            type="button"
            class="text-button"
            [disabled]="sightings.busy()"
            (click)="recover()"
          >
            Recuperar datos válidos
          </button>
        } @else if (sightings.issue() === 'unavailable') {
          <p>
            No pudimos leer el historial local. Revisa el almacenamiento del navegador y recarga. No
            se han sobrescrito tus avistamientos.
          </p>
        } @else if (sightings.cleanupPending()) {
          <p>
            Los registros están guardados, pero hay fotografías o limpieza local pendientes. Se
            reintentará al recargar la página o guardar otro cambio.
          </p>
        }
        @if (error()) {
          <p role="alert">{{ error() }}</p>
        }
      </div>
    </div>
  }`,
  styles: `
    .notice {
      display: flex;
      gap: 0.65rem;
      align-items: flex-start;
      margin: 1rem 0;
      border: 1px solid var(--color-border);
      border-radius: 8px;
      padding: 1rem;
      background: var(--color-warning-soft);
      color: var(--color-text);
      font-size: var(--font-size-secondary);
    }
    app-icon {
      margin-top: 0.25rem;
    }
    p {
      margin: 0 0 0.4rem;
    }
  `,
})
export class SightingStorageNotice {
  protected readonly sightings = inject(SightingsService);
  private readonly document = inject(DOCUMENT);
  protected readonly error = signal('');
  protected async recover(): Promise<void> {
    if (
      !this.document.defaultView?.confirm(
        '¿Recuperar los avistamientos válidos y descartar las entradas dañadas y sus fotos sin asociación? Tus colecciones y descubrimientos manuales se conservarán.',
      )
    )
      return;
    this.error.set('');
    try {
      await this.sightings.recover();
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No pudimos recuperar el historial.');
    }
  }
}
