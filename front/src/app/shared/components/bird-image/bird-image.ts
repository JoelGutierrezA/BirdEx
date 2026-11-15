import { ChangeDetectionStrategy, Component, effect, input, signal } from '@angular/core';
import { Photo } from '../../models/photo';
import { Icon } from '../icon/icon';

@Component({
  selector: 'app-bird-image',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (photo(); as image) {
      @if (!failed()) {
        <img
          [src]="image.src"
          [alt]="name()"
          [width]="image.width"
          [height]="image.height"
          [attr.loading]="priority() ? 'eager' : 'lazy'"
          [attr.fetchpriority]="priority() ? 'high' : 'auto'"
          decoding="async"
          (error)="failed.set(true)"
        />
      }
    }
    @if (!photo() || failed()) {
      <div
        class="placeholder"
        role="img"
        [attr.aria-label]="'Fotografía no disponible de ' + name()"
      >
        <app-icon name="feather" />
        <span>Fotografía no disponible</span>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
      height: 100%;
      background: var(--color-primary-soft);
      overflow: hidden;
    }
    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .placeholder {
      display: grid;
      place-content: center;
      justify-items: center;
      gap: 0.8rem;
      height: 100%;
      min-height: 12rem;
      padding: 1.5rem;
      color: var(--color-text-secondary);
      font-size: var(--font-size-secondary);
      text-align: center;
      background: radial-gradient(
        ellipse at 30% 20%,
        var(--color-primary-soft),
        var(--color-info-soft)
      );
    }
    app-icon {
      width: 3rem;
      height: 3rem;
    }
  `,
})
export class BirdImage {
  readonly photo = input<Photo | null>(null);
  readonly name = input.required<string>();
  readonly priority = input(false);
  protected readonly failed = signal(false);

  constructor() {
    effect(() => {
      this.photo();
      this.failed.set(false);
    });
  }
}
