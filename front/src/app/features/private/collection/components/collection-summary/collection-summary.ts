import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { Icon } from '../../../../../shared/components/icon/icon';
import { CollectionProgress as Progress } from '../../models/collection';
import { CollectionProgress } from '../collection-progress/collection-progress';
@Component({
  selector: 'app-collection-summary',
  imports: [CollectionProgress, Icon],
  templateUrl: './collection-summary.html',
  styleUrl: './collection-summary.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionSummary implements OnInit {
  private readonly document = inject(DOCUMENT);
  readonly progress = input.required<Progress>();
  readonly collapsible = input(false);
  readonly kpiOnly = input(false);
  readonly storageKey = input<string | null>(null);
  protected readonly expanded = signal(true);
  readonly sightingsCount = input<number | null>(null);

  ngOnInit(): void {
    const key = this.storageKey();
    if (!key) return;
    this.expanded.set(false);
    try {
      this.expanded.set(this.document.defaultView?.localStorage.getItem(key) === 'true');
    } catch {
      // Keep the initial collapsed state when browser storage is unavailable.
    }
  }

  protected toggleExpanded(): void {
    this.expanded.update((value) => !value);
    const key = this.storageKey();
    if (!key) return;
    try {
      this.document.defaultView?.localStorage.setItem(key, String(this.expanded()));
    } catch {
      // The accordion remains usable even when its preference cannot be saved.
    }
  }
}
