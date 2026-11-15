import { Component, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Icon } from './shared/components/icon/icon';

@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Icon],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
  host: {
    '(document:click)': 'handleOutsideInteraction($event)',
    '(document:focusin)': 'handleOutsideInteraction($event)',
    '(document:keydown.escape)': 'closeMenu(true)',
    '(window:resize)': 'closeMenu()',
  },
})
export class App {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly menuOpen = signal(false);

  constructor() {
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.closeMenu());
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected closeMenu(restoreFocus = false): void {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    if (restoreFocus) {
      this.element.nativeElement.querySelector<HTMLButtonElement>('.menu-toggle')?.focus();
    }
  }

  protected handleOutsideInteraction(event: Event): void {
    if (!this.menuOpen() || !event.target) return;
    const header = this.element.nativeElement.querySelector('.site-header');
    if (!header?.contains(event.target as Node)) this.closeMenu();
  }
}
