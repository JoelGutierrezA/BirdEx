import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Bird } from '../../../../../shared/catalog/models/bird';
import {
  CollectionDraft,
  PersonalCollection,
  COLLECTION_NAME_MAX,
  COLLECTION_DESCRIPTION_MAX,
} from '../../models/collection';
import { Icon } from '../../../../../shared/components/icon/icon';

@Component({
  selector: 'app-collection-form',
  imports: [FormsModule, Icon],
  templateUrl: './collection-form.html',
  styleUrl: './collection-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionForm {
  readonly collection = input<PersonalCollection>();
  readonly birds = input<readonly Bird[]>([]);
  readonly save = output<CollectionDraft>();
  readonly cancel = output<void>();
  protected readonly name = signal('');
  protected readonly description = signal('');
  protected readonly selectedIds = signal<ReadonlySet<string>>(new Set());
  protected readonly error = signal('');
  protected readonly nameMax = COLLECTION_NAME_MAX;
  protected readonly descriptionMax = COLLECTION_DESCRIPTION_MAX;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    afterNextRender(() => {
      const collection = this.collection();
      this.name.set(collection?.name ?? '');
      this.description.set(collection?.description ?? '');
      this.selectedIds.set(new Set(collection?.birdIds ?? []));
      const dialog = this.dialog().nativeElement;
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    });
  }

  protected toggleBird(id: string): void {
    const selected = new Set(this.selectedIds());
    if (selected.has(id)) selected.delete(id);
    else selected.add(id);
    this.selectedIds.set(selected);
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const name = this.name().trim();
    const description = this.description().trim();
    if (!name || name.length > this.nameMax || description.length > this.descriptionMax) {
      this.error.set('Escribe un nombre de hasta 80 caracteres y una descripción de hasta 500.');
      this.dialog()
        .nativeElement.querySelector<HTMLInputElement | HTMLTextAreaElement>(
          !name || name.length > this.nameMax ? '#collection-name' : '#collection-description',
        )
        ?.focus();
      return;
    }
    this.close();
    this.save.emit({ name, description, birdIds: [...this.selectedIds()] });
  }

  protected dismiss(event?: Event): void {
    event?.preventDefault();
    this.close();
    this.cancel.emit();
  }

  private close(): void {
    const dialog = this.dialog().nativeElement;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }
}
