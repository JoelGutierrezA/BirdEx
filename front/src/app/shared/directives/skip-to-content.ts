import { DOCUMENT } from '@angular/common';
import { Directive, inject, input } from '@angular/core';

/** Evita que el href con fragmento se resuelva contra el base href de Angular. */
@Directive({
  selector: 'a[appSkipToContent]',
  host: { '(click)': 'skip($event)' },
})
export class SkipToContent {
  private readonly document = inject(DOCUMENT);
  readonly appSkipToContent = input.required<string>();

  protected skip(event: Event): void {
    const content = this.document.getElementById(this.appSkipToContent());
    if (!content) return;
    event.preventDefault();
    content.focus({ preventScroll: true });
    content.scrollIntoView({ block: 'start' });
  }
}
