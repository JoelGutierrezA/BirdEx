import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  OnChanges,
  afterNextRender,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CHILE_REGIONS } from '../../../../../shared/catalog/data/geography.mock';
import { HABITATS } from '../../../../../shared/catalog/data/habitats.mock';
import {
  BirdDraft,
  CatalogEntry,
  draftFromBird,
} from '../../../../../shared/catalog/models/catalog-overlay';
import { normalizeSearch } from '../../../../../shared/catalog/services/catalog-filter';
import { AdminCatalogService } from '../../services/admin-catalog.service';
import { Bird } from '../../../../../shared/catalog/models/bird';
@Component({
  selector: 'app-admin-bird-form',
  imports: [FormsModule],
  templateUrl: './admin-bird-form.html',
  styles: `
    .form-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1.2rem;
    }
    .wide {
      grid-column: 1/-1;
    }
    fieldset {
      min-width: 0;
      margin: 0;
      padding: 1rem;
      border: 1px solid var(--color-control-border);
      border-radius: 8px;
    }
    legend {
      padding: 0 0.4rem;
      color: var(--color-deep-blue);
      font-weight: 600;
    }
    .checks {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.2rem 0.7rem;
    }
    .checks label {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      min-height: 44px;
      font-size: var(--font-size-secondary);
    }
    input[type='checkbox'] {
      width: 18px;
      height: 18px;
      flex-shrink: 0;
      accent-color: var(--color-primary);
    }
    .actions {
      margin-top: 1.5rem;
    }
    @media (max-width: 650px) {
      .form-grid,
      .checks {
        grid-template-columns: 1fr;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminBirdForm implements OnChanges {
  readonly entry = input<CatalogEntry | null>(null);
  readonly saved = output<string>();
  readonly cancelled = output<void>();
  protected readonly catalog = inject(AdminCatalogService);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  protected get habitats() {
    return this.catalog.real() ? this.catalog.options().habitats : HABITATS;
  }
  protected get regions() {
    return this.catalog.real()
      ? this.catalog.options().regions.filter((region) => region.countryId === 'CL')
      : CHILE_REGIONS;
  }
  protected get references() {
    return this.catalog.photoReferences;
  }
  protected draft: BirdDraft = {
    id: '',
    commonName: '',
    scientificName: '',
    family: '',
    description: '',
    habitatIds: [],
    regionIds: [],
    photoReferenceId: '',
  };
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly invalid = signal(false);
  private idEdited = false;
  private initializedId: string | null = null;
  private baseline?: Bird;
  ngOnChanges(): void {
    const entry = this.entry();
    if (entry && entry.bird.id !== this.initializedId) {
      this.draft = draftFromBird(entry.bird);
      this.baseline = entry.bird;
      this.initializedId = entry.bird.id;
    }
  }
  protected nameChanged(value: string): void {
    this.draft.commonName = value;
    if (!this.entry() && !this.idEdited)
      this.draft.id = normalizeSearch(value)
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 100);
  }
  protected changeId(value: string): void {
    this.idEdited = true;
    this.draft.id = value;
  }
  protected toggle(kind: 'habitatIds' | 'regionIds', id: string): void {
    const values = new Set(this.draft[kind]);
    values.has(id) ? values.delete(id) : values.add(id);
    this.draft = { ...this.draft, [kind]: [...values] };
  }
  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    this.invalid.set(true);
    this.error.set('');
    const form = this.element.nativeElement.querySelector('form')!;
    if (!form.checkValidity()) {
      this.error.set('Completa los campos obligatorios indicados.');
      this.element.nativeElement.querySelector<HTMLElement>(':invalid:not(form)')?.focus();
      return;
    }
    this.busy.set(true);
    try {
      const id = await this.catalog.save(this.draft, this.entry()?.bird.id, this.baseline);
      this.saved.emit(id);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No pudimos guardar la especie.');
      afterNextRender(
        () => this.element.nativeElement.querySelector<HTMLElement>('.form-error')?.focus(),
        { injector: this.injector },
      );
    } finally {
      this.busy.set(false);
    }
  }
}
