import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { SESSION_ACCESS } from '../../features/session/demo-session.service';
import { BrandFooter } from '../../shared/components/brand-footer/brand-footer';
import { Sidebar } from './sidebar/sidebar';
import { BottomNavigation } from './bottom-navigation/bottom-navigation';
import { InternalHeader } from './internal-header/internal-header';
import { SkipToContent } from '../../shared/directives/skip-to-content';
@Component({
  selector: 'app-internal-layout',
  imports: [RouterOutlet, BrandFooter, Sidebar, BottomNavigation, InternalHeader, SkipToContent],
  templateUrl: './internal-layout.html',
  styleUrl: './internal-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InternalLayout {
  private readonly session = inject(SESSION_ACCESS);
  private readonly router = inject(Router);
  protected readonly ending = signal(false);
  protected async exit(): Promise<void> {
    if (this.ending()) return;
    this.ending.set(true);
    try {
      await this.session.end();
      await this.router.navigateByUrl('/login', { replaceUrl: true });
    } finally {
      this.ending.set(false);
    }
  }
}
