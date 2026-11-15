import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { CollectionService } from '../../../collection/services/collection.service';
import { PersonalSighting } from '../../models/sighting';
import { observationDateLabel } from '../../models/sighting-validation';
import { SightingsService } from '../../services/sightings.service';

@Component({
  selector: 'app-delete-sighting',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<dialog
    #dialog
    aria-labelledby="delete-sighting-title"
    (cancel)="cancelDeletion($event)"
  >
    <h2 id="delete-sighting-title">¿Eliminar este avistamiento?</h2>
    <p>{{ sightings.birdName(record().birdId) }} · {{ dateLabel(record().observedOn) }}</p>
    <p>Se eliminará el registro y su fotografía local, si tiene una.</p>
    @if (last() && knownSpecies() && !collection.isManuallyDiscovered(record().birdId)) {
      <label class="keep"
        ><input
          type="checkbox"
          [checked]="keepDiscovered()"
          (change)="toggleKeep()"
          [disabled]="busy()"
        />Conservar esta especie como descubierta</label
      >
      <p class="hint">
        Es su último avistamiento. Puedes mantener el descubrimiento o dejar la especie pendiente.
      </p>
    } @else if (knownSpecies()) {
      <p class="hint">
        La especie seguirá descubierta porque conserva un descubrimiento manual o más avistamientos.
      </p>
    } @else {
      <p class="hint">La especie de este registro no está disponible en el catálogo actual.</p>
    }
    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    }
    <div class="actions">
      <button type="button" [disabled]="busy()" (click)="cancelDeletion()">Cancelar</button>
      <button type="button" class="confirm" [disabled]="busy()" (click)="remove()">
        {{ busy() ? 'Eliminando…' : 'Eliminar avistamiento' }}
      </button>
    </div>
  </dialog>`,
  styles: `
    dialog {
      width: min(520px, calc(100% - 32px));
      max-height: calc(100svh - 32px);
      border: 1px solid var(--color-control-border);
      border-radius: 12px;
      padding: 1.5rem;
      color: var(--color-text);
      background: var(--color-surface);
    }
    dialog::backdrop {
      background: color-mix(in srgb, var(--color-deep-blue) 60%, transparent);
    }
    h2 {
      margin: 0;
      font-size: var(--font-size-h2-mobile);
    }
    .hint {
      color: var(--color-text-secondary);
      font-size: var(--font-size-secondary);
    }
    .keep {
      display: flex;
      gap: 0.65rem;
      align-items: flex-start;
      font-size: var(--font-size-secondary);
    }
    input {
      width: 18px;
      height: 18px;
      flex-shrink: 0;
      accent-color: var(--color-primary);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 0.75rem;
      margin-top: 1.5rem;
    }
    button {
      min-height: 44px;
      border: 1px solid var(--color-control-border);
      border-radius: 6px;
      padding: 0.7rem 0.9rem;
      color: var(--color-primary);
      background: var(--color-surface);
      font-size: var(--font-size-button);
    }
    .confirm {
      background: var(--color-primary);
      color: var(--color-surface);
    }
    .error {
      background: var(--color-warning-soft);
      padding: 0.7rem;
      font-size: var(--font-size-secondary);
    }
  `,
})
export class DeleteSighting {
  readonly record = input.required<PersonalSighting>();
  readonly deleted = output<void>();
  readonly cancel = output<void>();
  protected readonly sightings = inject(SightingsService);
  protected readonly collection = inject(CollectionService);
  protected readonly last = computed(() => this.sightings.count(this.record().birdId) === 1);
  protected readonly knownSpecies = computed(() =>
    this.sightings.birds().some((bird) => bird.id === this.record().birdId),
  );
  protected readonly keepDiscovered = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly dateLabel = observationDateLabel;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly destroyRef = inject(DestroyRef);
  constructor() {
    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    });
  }
  protected toggleKeep(): void {
    this.keepDiscovered.update((value) => !value);
  }
  protected cancelDeletion(event?: Event): void {
    event?.preventDefault();
    if (this.busy()) return;
    this.close();
    this.cancel.emit();
  }
  protected async remove(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      if (
        this.last() &&
        this.knownSpecies() &&
        this.keepDiscovered() &&
        !this.collection.isManuallyDiscovered(this.record().birdId)
      ) {
        if (!(await this.collection.retainDiscovery(this.record().birdId)))
          throw new Error(
            'No pudimos conservar el descubrimiento. No eliminamos el avistamiento; revisa el almacenamiento y reintenta.',
          );
      }
      await this.sightings.remove(this.record());
      this.close();
      if (!this.destroyRef.destroyed) this.deleted.emit();
    } catch (error) {
      this.error.set(
        error instanceof Error ? error.message : 'No pudimos eliminar el avistamiento.',
      );
    } finally {
      this.busy.set(false);
    }
  }
  private close(): void {
    const dialog = this.dialog().nativeElement;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }
}
