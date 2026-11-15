import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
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
    @for (item of sections(); track item.id) {
      <a
        [routerLink]="item.path"
        [class.active]="isActive(item.id)"
        [class.home-action]="mode() === 'bottom' && item.id === 'home'"
        [attr.aria-current]="isActive(item.id) ? 'page' : null"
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
      grid-template-columns: repeat(5, minmax(0, 1fr));
      align-items: center;
      gap: 0;
      width: 100%;
      aspect-ratio: 6.08;
      min-height: 48px;
      padding-inline: 2.5%;
      border: 1px solid var(--color-primary);
      border-radius: 999px;
      background: var(--color-surface);
      box-shadow: 0 7px 16px color-mix(in srgb, var(--color-primary) 18%, transparent);
    }
    .bottom a {
      position: relative;
      justify-content: center;
      justify-self: center;
      gap: 0;
      width: 100%;
      height: 100%;
      min-width: 44px;
      min-height: 44px;
      padding: 0;
      border: 0;
      border-radius: 999px;
      background: transparent;
    }
    .bottom a:hover {
      background: var(--color-secondary-soft);
    }
    .bottom a.active::after {
      content: '';
      position: absolute;
      bottom: 5%;
      left: calc(50% - 3px);
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--color-primary);
    }
    .bottom .section-icon {
      width: 96%;
      height: 88%;
    }
    .bottom a.home-action {
      z-index: 1;
      width: 104%;
      height: auto;
      aspect-ratio: 1;
      transform: translateY(-15%);
      border: 3px solid var(--color-secondary-soft);
      background: linear-gradient(
        165deg,
        var(--color-secondary),
        var(--color-primary) 52%,
        var(--color-deep-blue)
      );
      box-shadow: 0 5px 12px color-mix(in srgb, var(--color-secondary) 28%, transparent);
    }
    .bottom a.home-action.active::after {
      bottom: 5px;
      background: var(--color-surface);
    }
    .bottom .home-action .section-icon {
      width: 110%;
      height: 110%;
      max-width: none;
    }
    .bottom a:focus-visible {
      outline-offset: 2px;
    }
    .bottom span {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `,
})
export class NavigationLinks {
  readonly mode = input<'sidebar' | 'bottom'>('sidebar');
  protected readonly sections = computed(() =>
    this.mode() === 'bottom'
      ? (['maps', 'catalog', 'home', 'collection', 'profile'] as const).map((id) =>
          INTERNAL_SECTIONS.find((section) => section.id === id)!,
        )
      : INTERNAL_SECTIONS,
  );
  protected readonly context = inject(NavigationContext);
  protected isActive(id: string): boolean {
    const activeId = this.context.section()?.id;
    return (
      activeId === id || (this.mode() === 'bottom' && activeId === 'settings' && id === 'profile')
    );
  }
}
