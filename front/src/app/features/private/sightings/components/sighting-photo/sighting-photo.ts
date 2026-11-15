import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { Icon } from '../../../../../shared/components/icon/icon';
import { SightingsService } from '../../services/sightings.service';

@Component({
  selector: 'app-sighting-photo',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (url() && !error()) {
      <img
        [src]="url()"
        [alt]="'Fotografía de tu avistamiento de ' + name()"
        [class.thumbnail]="thumbnail()"
        (error)="imageFailed()"
      />
    } @else {
      <div class="placeholder" [class.thumbnail]="thumbnail()">
        <app-icon name="camera" />
        <span>{{ loading() ? 'Cargando fotografía…' : error() || 'Sin fotografía' }}</span>
        @if (error() && retryAllowed()) {
          <button type="button" class="text-button" (click)="retryPhoto()">
            Reintentar fotografía
          </button>
        }
      </div>
    }`,
  styles: `
    :host {
      display: block;
      min-width: 0;
      overflow: hidden;
      border-radius: 10px;
      background: var(--color-primary-soft);
    }
    img {
      display: block;
      width: 100%;
      max-height: 600px;
      object-fit: contain;
    }
    img.thumbnail {
      height: 210px;
      object-fit: cover;
    }
    .placeholder {
      display: grid;
      min-height: 220px;
      align-content: center;
      justify-items: center;
      gap: 0.75rem;
      padding: 1.5rem;
      color: var(--color-text-secondary);
      font-size: var(--font-size-secondary);
      text-align: center;
    }
    .placeholder.thumbnail {
      height: 210px;
      min-height: 0;
    }
    app-icon {
      width: 2rem;
      height: 2rem;
      color: var(--color-primary);
    }
  `,
})
export class SightingPhoto {
  readonly photoId = input<string | null>(null);
  readonly blob = input<Blob | null>(null);
  readonly name = input('esta especie');
  readonly thumbnail = input(false);
  readonly retryAllowed = input(true);
  protected readonly retry = signal(0);
  protected readonly url = signal<string | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  private readonly sightings = inject(SightingsService);

  constructor() {
    effect((onCleanup) => {
      const id = this.photoId(),
        blob = this.blob();
      this.retry();
      let disposed = false,
        objectUrl: string | undefined;
      this.url.set(null);
      this.error.set('');
      this.loading.set(Boolean(id || blob));
      const display = (photo: Blob | undefined) => {
        if (disposed) return;
        if (photo) {
          objectUrl = URL.createObjectURL(photo);
          this.url.set(objectUrl);
        } else if (id) this.error.set('Fotografía no disponible en este navegador.');
        this.loading.set(false);
      };
      if (blob) display(blob);
      else if (id)
        void this.sightings
          .photo(id)
          .then(display)
          .catch(() => {
            if (!disposed) {
              this.error.set('No pudimos abrir la fotografía local.');
              this.loading.set(false);
            }
          });
      else this.loading.set(false);
      onCleanup(() => {
        disposed = true;
        if (objectUrl) URL.revokeObjectURL(objectUrl);
      });
    });
  }
  protected imageFailed(): void {
    this.error.set('La fotografía no se puede mostrar. Puedes reemplazarla al editar.');
  }
  protected retryPhoto(): void {
    this.retry.update((value) => value + 1);
  }
}
