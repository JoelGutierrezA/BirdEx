import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { SESSION_ACCESS } from '../../shared/session/demo-session.service';
import { BrandFooter } from '../../shared/components/brand-footer/brand-footer';
import { Sidebar } from './sidebar/sidebar';
import { BottomNavigation } from './bottom-navigation/bottom-navigation';
import { InternalHeader } from './internal-header/internal-header';
import { SkipToContent } from '../../shared/directives/skip-to-content';
import { CatalogNotice } from '../../features/private/catalog/components/catalog-notice/catalog-notice';
import { APP_ENVIRONMENT } from '../../shared/config/app-environment';
@Component({
  selector: 'app-internal-layout',
  imports: [
    RouterOutlet,
    BrandFooter,
    Sidebar,
    BottomNavigation,
    InternalHeader,
    SkipToContent,
    CatalogNotice,
  ],
  templateUrl: './internal-layout.html',
  styleUrl: './internal-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InternalLayout {
  protected readonly demoMode = inject(APP_ENVIRONMENT).mode === 'demo';
  private readonly session = inject(SESSION_ACCESS);
  private readonly router = inject(Router);
  protected readonly ending = signal(false);
  protected readonly sidebarHidden = signal(false);

  protected toggleSidebar(): void {
    this.sidebarHidden.update((hidden) => !hidden);
  }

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
