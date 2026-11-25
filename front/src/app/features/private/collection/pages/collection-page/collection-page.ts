import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icon } from '../../../../../shared/components/icon/icon';
import { CollectionCard } from '../../components/collection-card/collection-card';
import { CollectionForm } from '../../components/collection-form/collection-form';
import { CollectionSummary } from '../../components/collection-summary/collection-summary';
import { CollectionProgress } from '../../components/collection-progress/collection-progress';
import { StorageNotice } from '../../components/storage-notice/storage-notice';
import { CollectionDraft, PersonalCollection } from '../../models/collection';
import { CollectionService } from '../../services/collection.service';

@Component({
  selector: 'app-collection-page',
  imports: [
    Icon,
    FormsModule,
    CollectionCard,
    CollectionForm,
    CollectionProgress,
    CollectionSummary,
    StorageNotice,
    RouterLink,
  ],
  templateUrl: './collection-page.html',
  styleUrl: './collection-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionPage {
  protected readonly collection = inject(CollectionService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly query = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  protected readonly selected = computed(
    () =>
      this.collection.collections().find((view) => view.id === this.query().get('collection')) ??
      this.collection.collections()[0],
  );
  protected readonly geographic = computed(() =>
    this.collection.collections().filter((view) => view.kind === 'region'),
  );
  protected readonly personal = computed(() =>
    this.collection.collections().filter((view) => view.kind === 'custom'),
  );
  protected readonly editor = signal<{ collection?: PersonalCollection } | null>(null);
  protected readonly message = signal('');

  protected selectCollection(id: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { collection: id === 'country:CL' ? null : id, status: null },
      replaceUrl: true,
    });
  }

  protected openEditor(id?: string): void {
    const collection = this.findPersonal(id);
    if (id && !collection) return;
    this.message.set('');
    this.editor.set({ collection });
  }

  protected saveCollection(draft: CollectionDraft): void {
    const existing = this.editor()?.collection;
    const id = existing
      ? this.collection.updateCollection(existing.id, draft)
        ? existing.id
        : null
      : this.collection.createCollection(draft);
    this.editor.set(null);
    if (!id) {
      this.message.set('No pudimos guardar la colección. Revisa el nombre y vuelve a intentarlo.');
      return;
    }
    this.message.set(existing ? 'Colección actualizada.' : 'Colección creada.');
    this.selectCollection(`custom:${id}`);
  }

  protected deleteCollection(id: string): void {
    const collection = this.findPersonal(id);
    if (
      !collection ||
      !this.document.defaultView?.confirm(
        `¿Eliminar la colección «${collection.name}»? Las especies descubiertas se conservarán en tu álbum y en las demás colecciones.`,
      )
    )
      return;
    const selected = this.selected()?.id === id;
    this.collection.deleteCollection(collection.id);
    if (selected) this.selectCollection('country:CL');
    this.message.set(`Colección «${collection.name}» eliminada. Tu progreso se conserva.`);
  }

  private findPersonal(id?: string): PersonalCollection | undefined {
    return this.collection
      .personalCollections()
      .find((collection) => `custom:${collection.id}` === id);
  }
}
