import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { INTERNAL_SECTIONS, NavigationContext } from '../navigation-context';

@Component({
  selector: 'app-navigation-links',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nav
    [class.bottom]="mode() === 'bottom'"
    [attr.aria-label]="mode() === 'bottom' ? 'Navegación inferior' : 'Navegación lateral'"
  >
    @for (item of sections; track item.id) {
      <a
        [routerLink]="item.path"
        [class.active]="context.section()?.id === item.id"
        [attr.aria-current]="context.section()?.id === item.id ? 'page' : null"
      >
        <img
          class="section-icon"
          [src]="item.image"
          alt=""
          width="1387"
          height="1134"
          decoding="async"
        /><span>{{ mode() === 'bottom' ? item.mobileLabel : item.label }}</span>
      </a>
    }
  </nav>`,
  styles: `
    :host {
      display: block;
    }
    nav {
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }
    a {
      display: flex;
      align-items: center;
      gap: 0.8rem;
      min-height: 50px;
      border: 1px solid transparent;
      border-radius: 8px;
      padding: 0.7rem 0.9rem;
      color: var(--color-text-secondary);
      text-decoration: none;
      font-size: var(--font-size-nav);
      font-weight: var(--font-weight-medium);
    }
    a:hover {
      background: var(--color-secondary-soft);
      color: var(--color-secondary-strong);
    }
    a.active {
      color: var(--color-primary);
      background: var(--color-primary-soft);
      border-color: var(--color-primary);
      font-weight: var(--font-weight-semibold);
    }
    .section-icon {
      width: 40px;
      height: 40px;
      object-fit: contain;
      flex-shrink: 0;
    }
    .bottom {
      display: grid;
      grid-template-columns: 1fr 1.15fr 1fr 1fr 1.05fr;
      gap: 2px;
    }
    .bottom a {
      flex-direction: column;
      justify-content: center;
      gap: 4px;
      min-height: 56px;
      padding: 5px 1px;
      border-radius: 7px;
      font-size: var(--font-size-label);
      line-height: 1.25;
      text-align: center;
    }
    .bottom .section-icon {
      width: 38px;
      height: 32px;
    }
    .bottom span {
      max-width: 100%;
      white-space: nowrap;
    }
  `,
})
export class NavigationLinks {
  readonly mode = input<'sidebar' | 'bottom'>('sidebar');
  protected readonly sections = INTERNAL_SECTIONS;
  protected readonly context = inject(NavigationContext);
}
