import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CatalogService } from '../../../../shared/catalog/services/catalog.service';
import { PersonalSighting, PhotoChange, SightingDraft, SightingError } from '../models/sighting';
import { validateSightingDraft } from '../models/sighting-validation';
import { SightingLoadResult, SightingRepository } from '../storage/sighting-repository';
import { LocalSightingRepository } from '../storage/local-sighting-repository';
import { PreferencesService } from '../../settings/services/preferences.service';
import { communityRepresentation } from '../models/sighting-privacy';
import { validatePhoto } from './photo-validation';

export const SIGHTING_REPOSITORY = new InjectionToken<SightingRepository>('SightingRepository', {
  providedIn: 'root',
  factory: () => inject(LocalSightingRepository),
});

@Injectable({ providedIn: 'root' })
export class SightingsService {
  private readonly repository = inject(SIGHTING_REPOSITORY);
  private readonly catalog = inject(CatalogService);
  readonly birds = toSignal(this.catalog.allBirds(), { initialValue: [] });
  readonly selectableBirds = computed(() =>
    this.birds().filter((bird) => this.catalog.isVisible(bird.id)),
  );
  private readonly entries = signal<readonly PersonalSighting[]>([]);
  readonly records = this.entries.asReadonly();
  private readonly preferences = inject(PreferencesService);
  readonly communityCandidates = computed(() => {
    const ids = new Set(this.selectableBirds().map((bird) => bird.id));
    return this.records().flatMap((record) => {
      const candidate = communityRepresentation(record, this.preferences.profileVisibility(), ids);
      return candidate ? [candidate] : [];
    });
  });
  readonly loading = signal(true);
  readonly issue = signal<'invalid' | 'unavailable' | null>(null);
  readonly cleanupPending = signal(false);
  readonly busy = signal(false);
  readonly writable = computed(() => !this.loading() && !this.issue());
  readonly counts = computed<ReadonlyMap<string, number>>(() => {
    const counts = new Map<string, number>();
    for (const record of this.records())
      counts.set(record.birdId, (counts.get(record.birdId) ?? 0) + 1);
    return counts;
  });
  readonly ready: Promise<void>;

  constructor() {
    this.ready = this.repository
      .load()
      .then((result) => this.accept(result))
      .catch(() => this.issue.set('unavailable'))
      .finally(() => this.loading.set(false));
  }

  count(birdId: string): number {
    return this.counts().get(birdId) ?? 0;
  }
  birdName(birdId: string): string {
    return (
      this.birds().find((bird) => bird.id === birdId)?.commonName ??
      'Especie fuera del catálogo actual'
    );
  }

  async save(
    draft: SightingDraft,
    photo: PhotoChange,
    id?: string,
    revision?: number,
  ): Promise<string> {
    await this.ready;
    if (!this.writable())
      throw new SightingError(
        'storage',
        'Revisa el aviso de almacenamiento antes de guardar. Tu formulario se conserva.',
      );
    const clean = validateSightingDraft(draft, new Set(this.birds().map((bird) => bird.id)));
    const change =
      photo.kind === 'replace'
        ? { kind: 'replace' as const, blob: await validatePhoto(photo.blob) }
        : photo;
    this.busy.set(true);
    try {
      const result = await this.repository.save(clean, change, id, revision);
      this.accept(result);
      return result.id;
    } finally {
      this.busy.set(false);
    }
  }

  async remove(record: PersonalSighting): Promise<void> {
    await this.ready;
    if (!this.writable())
      throw new SightingError(
        'storage',
        'El almacenamiento no está disponible. No se eliminó el registro.',
      );
    this.busy.set(true);
    try {
      this.accept(await this.repository.remove(record.id, record.revision));
    } finally {
      this.busy.set(false);
    }
  }

  async recover(): Promise<void> {
    this.busy.set(true);
    try {
      this.accept(await this.repository.recover());
    } finally {
      this.busy.set(false);
    }
  }

  photo(id: string): Promise<Blob | undefined> {
    return this.repository.getPhoto(id);
  }

  async erasePersonalData(): Promise<boolean> {
    await this.ready;
    this.busy.set(true);
    try {
      const result = await this.repository.erasePersonalData();
      this.accept(result);
      return result.photosDeleted;
    } finally {
      this.busy.set(false);
    }
  }

  private accept(result: SightingLoadResult): void {
    this.entries.set(result.sightings);
    this.issue.set(result.issue);
    this.cleanupPending.set(result.cleanupPending);
  }
}
