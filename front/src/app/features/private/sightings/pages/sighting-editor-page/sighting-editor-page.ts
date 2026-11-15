import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icon } from '../../../../../shared/components/icon/icon';
import { SightingForm, SightingSubmission } from '../../components/sighting-form/sighting-form';
import { SightingStorageNotice } from '../../components/storage-notice/sighting-storage-notice';
import { SightingsService } from '../../services/sightings.service';

@Component({
  selector: 'app-sighting-editor-page',
  imports: [RouterLink, Icon, SightingForm, SightingStorageNotice],
  templateUrl: './sighting-editor-page.html',
  styleUrl: './sighting-editor-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SightingEditorPage {
  protected readonly sightings = inject(SightingsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  private readonly query = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  protected readonly id = computed(() => this.params().get('id'));
  protected readonly record = computed(
    () => this.sightings.records().find((record) => record.id === this.id()) ?? null,
  );
  protected readonly preselected = computed(() =>
    this.sightings.selectableBirds().some((bird) => bird.id === this.query().get('species'))
      ? this.query().get('species')!
      : '',
  );
  protected readonly formBirds = computed(() => {
    const active = this.sightings.selectableBirds();
    const historical = this.sightings.birds().find((bird) => bird.id === this.record()?.birdId);
    return historical && !active.some((bird) => bird.id === historical.id)
      ? [...active, historical]
      : active;
  });
  protected readonly formKey = computed(() => this.id() ?? `new-${this.preselected()}`);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected async save(submission: SightingSubmission): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    try {
      const id = await this.sightings.save(
        submission.draft,
        submission.photo,
        this.id() ?? undefined,
        submission.revision,
      );
      if (!this.destroyRef.destroyed)
        await this.router.navigate(['/mis-avistamientos', id], { replaceUrl: true });
    } catch (error) {
      if (!this.destroyRef.destroyed)
        this.error.set(
          error instanceof Error ? error.message : 'No pudimos guardar el avistamiento.',
        );
    } finally {
      this.saving.set(false);
    }
  }
  protected cancel(): void {
    void this.router.navigate(
      this.id() ? ['/mis-avistamientos', this.id()] : ['/mis-avistamientos'],
    );
  }
}
