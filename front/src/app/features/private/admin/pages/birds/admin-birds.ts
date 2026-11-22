import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CHILE_REGIONS } from '../../../../../shared/catalog/data/geography.mock';
import { CatalogEntry } from '../../../../../shared/catalog/models/catalog-overlay';
import { filterBirds } from '../../../../../shared/catalog/services/catalog-filter';
import { AdminCatalogService } from '../../services/admin-catalog.service';
import { AdminConfirm } from '../../components/confirm-action/admin-confirm';
@Component({
  selector: 'app-admin-birds',
  imports: [RouterLink, FormsModule, AdminConfirm],
  templateUrl: './admin-birds.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminBirds {
  protected readonly catalog = inject(AdminCatalogService);
  protected get regions() {
    return this.catalog.real() ? this.catalog.options().regions : CHILE_REGIONS;
  }
  protected query = '';
  protected family = '';
  protected region = '';
  protected readonly deleting = signal<CatalogEntry | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly confirmationError = signal('');
  private readonly createLink = viewChild.required<ElementRef<HTMLAnchorElement>>('createLink');
  private readonly injector = inject(Injector);
  protected filtered(): readonly CatalogEntry[] {
    const ids = new Set(
      filterBirds(
        this.catalog.entries().map((entry) => entry.bird),
        { q: this.query, family: this.family, region: this.region },
      ).map((bird) => bird.id),
    );
    return this.catalog.entries().filter((entry) => ids.has(entry.bird.id));
  }
  protected regionNames(entry: CatalogEntry): string {
    return this.regions
      .filter((region) => entry.bird.locations.some((place) => place.regionId === region.id))
      .map((region) => region.shortName)
      .join(', ');
  }
  protected askDelete(entry: CatalogEntry): void {
    this.confirmationError.set('');
    this.deleting.set(entry);
  }
  protected async toggle(entry: CatalogEntry): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.catalog.setVisibility(entry.bird.id, !entry.visible);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'No pudimos cambiar la visibilidad.');
    } finally {
      this.busy.set(false);
    }
  }
  protected async status(entry: CatalogEntry, value: string): Promise<void> {
    if (this.busy() || !['active', 'hidden', 'archived'].includes(value)) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.catalog.setStatus(entry.bird.id, value as 'active' | 'hidden' | 'archived');
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudo actualizar el estado.');
    } finally {
      this.busy.set(false);
    }
  }
  protected async remove(): Promise<void> {
    const entry = this.deleting();
    if (!entry || this.busy()) return;
    this.busy.set(true);
    try {
      await this.catalog.remove(entry.bird.id);
      this.deleting.set(null);
      afterNextRender(() => this.createLink().nativeElement.focus(), { injector: this.injector });
    } catch (e) {
      this.confirmationError.set(
        e instanceof Error ? e.message : 'No pudimos eliminar la especie.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}
