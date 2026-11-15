import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { Icon } from '../../../../../shared/components/icon/icon';
import { ExplorationService } from '../../services/exploration.service';
import { ExplorationLocation, LOCATION_KIND_LABELS } from '../../models/exploration';

@Component({
  selector: 'app-location-search',
  imports: [Icon],
  templateUrl: './location-search.html',
  styleUrl: './location-search.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocationSearch {
  private readonly exploration = inject(ExplorationService);
  readonly selectedLocation = input<ExplorationLocation | undefined>();
  readonly locationSelect = output<ExplorationLocation>();
  protected readonly query = signal('');
  protected readonly editing = signal(false);
  protected readonly labels = LOCATION_KIND_LABELS;
  private readonly matches = toSignal(
    toObservable(this.query).pipe(switchMap((query) => this.exploration.searchLocations(query))),
    { initialValue: [] },
  );
  protected readonly results = computed(() => this.matches().slice(0, this.query().trim() ? 7 : 3));

  constructor() {
    effect(() => {
      this.selectedLocation();
      this.editing.set(false);
      this.query.set('');
    });
  }

  protected search(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.editing.set(true);
  }

  protected select(location: ExplorationLocation): void {
    this.editing.set(false);
    this.query.set('');
    this.locationSelect.emit(location);
  }
}
