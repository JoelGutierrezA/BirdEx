import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Photo } from '../../models/photo';

@Component({
  selector: 'app-photo-credit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (photo(); as image) {
      <span
        >Foto:
        <a
          [href]="image.sourceUrl"
          target="_blank"
          rel="noopener noreferrer"
          [title]="image.title"
          >{{ image.author }}</a
        >
        ·
        <a [href]="image.licenseUrl" target="_blank" rel="noopener noreferrer">{{
          image.license
        }}</a>
        · Encuadre adaptado</span
      >
      @if (full()) {
        <span class="photo-title">{{ image.title }}</span>
      }
    }
  `,
  styles:
    ':host { display: block; color: var(--color-text-secondary); font-size: var(--font-size-secondary); line-height: var(--line-height-body); overflow-wrap: anywhere; } a { text-decoration: underline; text-underline-offset: 2px; } .photo-title { display: block; margin-top: .3rem; }',
})
export class PhotoCredit {
  readonly photo = input<Photo | null>(null);
  readonly full = input(false);
}
