import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Bird } from '../../../../../shared/catalog/models/bird';
import { Icon } from '../../../../../shared/components/icon/icon';
import {
  LocationInput,
  MAX_COMMENT_LENGTH,
  PersonalSighting,
  PhotoChange,
  SightingDraft,
} from '../../models/sighting';
import {
  localToday,
  parseLocation,
  validObservationDate,
  validateSightingDraft,
} from '../../models/sighting-validation';
import { PhotoPicker } from '../photo-picker/photo-picker';
import { LocationPicker } from '../location-picker/location-picker';

export interface SightingSubmission {
  readonly draft: SightingDraft;
  readonly photo: PhotoChange;
  readonly revision?: number;
}

@Component({
  selector: 'app-sighting-form',
  imports: [FormsModule, Icon, PhotoPicker, LocationPicker],
  templateUrl: './sighting-form.html',
  styleUrl: './sighting-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SightingForm {
  readonly initial = input<PersonalSighting | null>(null);
  readonly initialBirdId = input('');
  readonly birds = input<readonly Bird[]>([]);
  readonly busy = input(false);
  readonly writable = input(true);
  readonly saveError = input('');
  readonly save = output<SightingSubmission>();
  readonly cancelForm = output<void>();
  protected readonly birdId = signal('');
  protected readonly observedOn = signal(localToday());
  protected readonly visibility = signal<'private' | 'public'>('private');
  protected readonly publicLocationMode = signal<'approximate' | 'hidden'>('approximate');
  protected readonly comments = signal('');
  protected readonly location = signal<LocationInput | null>(null);
  protected readonly photo = signal<PhotoChange>({ kind: 'keep' });
  protected readonly photoBlocked = signal(false);
  protected readonly validationError = signal('');
  protected readonly errorField = signal('');
  protected readonly commentMax = MAX_COMMENT_LENGTH;
  protected readonly today = localToday;
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private baseline: PersonalSighting | null = null;
  private initialized = false;

  constructor() {
    effect(() => {
      const initial = this.initial(),
        preselected = this.initialBirdId();
      if (this.initialized) return;
      this.initialized = true;
      this.baseline = initial;
      this.birdId.set(initial?.birdId ?? preselected);
      this.observedOn.set(initial?.observedOn ?? localToday());
      this.comments.set(initial?.comments ?? '');
      this.visibility.set(initial?.visibility ?? 'private');
      this.publicLocationMode.set(initial?.publicLocationMode ?? 'approximate');
      this.location.set(
        initial?.location
          ? {
              latitude: '' + initial.location.latitude,
              longitude: '' + initial.location.longitude,
              name: initial.location.name,
            }
          : null,
      );
    });
  }
  protected speciesName(): string {
    return this.birds().find((bird) => bird.id === this.birdId())?.commonName ?? 'esta especie';
  }
  protected submit(event: Event): void {
    event.preventDefault();
    if (this.busy() || !this.writable()) return;
    this.validationError.set('');
    this.errorField.set('');
    try {
      if (!this.birds().some((bird) => bird.id === this.birdId())) {
        this.errorField.set('species');
        throw new Error('Selecciona la especie observada.');
      }
      if (!validObservationDate(this.observedOn())) {
        this.errorField.set('date');
        throw new Error('Indica una fecha válida que no sea posterior a hoy.');
      }
      let location;
      try {
        location = parseLocation(this.location());
      } catch (error) {
        this.errorField.set('location');
        throw error;
      }
      if (this.visibility() === 'public' && !location) {
        this.errorField.set('privacy');
        throw new Error(
          'Para compartir necesitas una ubicación válida. Puedes guardar como privado sin coordenadas.',
        );
      }
      if (this.photoBlocked()) {
        this.errorField.set('photo');
        throw new Error('Revisa la fotografía o elige continuar sin fotografía.');
      }
      const draft = validateSightingDraft(
        {
          visibility: this.visibility(),
          publicLocationMode: this.publicLocationMode(),
          birdId: this.birdId(),
          observedOn: this.observedOn(),
          location,
          comments: this.comments(),
        },
        new Set(this.birds().map((bird) => bird.id)),
      );
      this.save.emit({ draft, photo: this.photo(), revision: this.baseline?.revision });
    } catch (error) {
      this.validationError.set(
        error instanceof Error ? error.message : 'Revisa los datos del avistamiento.',
      );
      const selectors: Record<string, string> = {
        privacy: '#sighting-visibility',
        species: '#sighting-species',
        date: '#sighting-date',
        location: '#sighting-latitude',
        photo: '#sighting-photo-file',
      };
      this.element.nativeElement
        .querySelector<HTMLElement>(selectors[this.errorField()] ?? '#sighting-comments')
        ?.focus();
    }
  }
}
