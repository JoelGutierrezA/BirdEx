import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Icon } from '../../../../../shared/components/icon/icon';
import { PhotoChange } from '../../models/sighting';
import { decodePhoto, validatePhoto } from '../../services/photo-validation';
import { SightingPhoto } from '../sighting-photo/sighting-photo';

@Component({
  selector: 'app-photo-picker',
  imports: [Icon, SightingPhoto],
  templateUrl: './photo-picker.html',
  styleUrl: './photo-picker.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotoPicker {
  readonly photoId = input<string | null>(null);
  readonly name = input('esta especie');
  readonly disabled = input(false);
  readonly photoChange = output<PhotoChange>();
  readonly blockedChange = output<boolean>();
  protected readonly blob = signal<Blob | null>(null);
  protected readonly removed = signal(false);
  protected readonly validating = signal(false);
  protected readonly error = signal('');
  private readonly destroyRef = inject(DestroyRef);

  protected async select(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.validating.set(true);
    this.error.set('');
    this.blockedChange.emit(true);
    try {
      const blob = await validatePhoto(file);
      await decodePhoto(blob);
      if (this.destroyRef.destroyed) return;
      this.blob.set(blob);
      this.removed.set(false);
      this.photoChange.emit({ kind: 'replace', blob });
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No pudimos leer la fotografía.');
    } finally {
      input.value = '';
      this.validating.set(false);
      if (!this.destroyRef.destroyed) this.blockedChange.emit(Boolean(this.error()));
    }
  }

  protected remove(): void {
    this.blob.set(null);
    this.removed.set(true);
    this.error.set('');
    this.photoChange.emit({ kind: 'remove' });
    this.blockedChange.emit(false);
  }
}
