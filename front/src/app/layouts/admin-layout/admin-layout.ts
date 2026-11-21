import { AuthService } from '../../shared/auth/auth.service';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { SESSION_ACCESS } from '../../shared/session/demo-session.service';
import { CatalogNotice } from '../../features/private/catalog/components/catalog-notice/catalog-notice';
import { Icon } from '../../shared/components/icon/icon';
import { SkipToContent } from '../../shared/directives/skip-to-content';
import { AdminNavigation } from './admin-navigation';
import { APP_ENVIRONMENT } from '../../shared/config/app-environment';
import { publishedDemoUsersPreviewAllowed } from '../../shared/session/demo-access';
@Component({
  selector: 'app-admin-layout',
  imports: [RouterLink, RouterOutlet, AdminNavigation, Icon, SkipToContent, CatalogNotice],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLayout {
  protected readonly usersDemoPreview = publishedDemoUsersPreviewAllowed(
    inject(APP_ENVIRONMENT),
    '/admin/usuarios',
  );
  protected readonly auth = inject(AuthService);
  private readonly session = inject(SESSION_ACCESS);
  private readonly router = inject(Router);
  private readonly menu = viewChild.required<ElementRef<HTMLDialogElement>>('menu');
  private readonly menuButton = viewChild.required<ElementRef<HTMLButtonElement>>('menuButton');
  protected readonly menuOpen = signal(false);
  protected openMenu(): void {
    const menu = this.menu().nativeElement;
    menu.showModal();
    this.menuOpen.set(true);
  }
  protected closeMenu(event?: Event): void {
    event?.preventDefault();
    const menu = this.menu().nativeElement;
    if (!menu.open) return;
    menu.close();
    this.menuOpen.set(false);
    this.menuButton().nativeElement.focus();
  }
  protected trapFocus(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const dialog = this.menu().nativeElement;
    const controls = dialog.querySelectorAll<HTMLElement>('a[href],button:not(:disabled)');
    const first = controls[0],
      last = controls[controls.length - 1],
      focused = dialog.ownerDocument.activeElement;
    if (event.shiftKey && focused === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && focused === last) {
      event.preventDefault();
      first?.focus();
    }
  }
  protected async exit(): Promise<void> {
    this.closeMenu();
    await this.session.end();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
