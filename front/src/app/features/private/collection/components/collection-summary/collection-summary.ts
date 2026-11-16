import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { CollectionProgress as Progress } from '../../models/collection';
import { CollectionProgress } from '../collection-progress/collection-progress';
@Component({
  selector: 'app-collection-summary',
  imports: [CollectionProgress],
  templateUrl: './collection-summary.html',
  styleUrl: './collection-summary.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionSummary {
  readonly progress = input.required<Progress>();
  readonly collapsible = input(false);
  protected readonly expanded = signal(true);
  readonly sightingsCount = input<number | null>(null);
}
