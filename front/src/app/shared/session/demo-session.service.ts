import { AuthService } from '../auth/auth.service';
import { DOCUMENT } from '@angular/common';
import { Injectable, InjectionToken, Signal, inject, signal } from '@angular/core';
import { APP_ENVIRONMENT } from '../config/app-environment';

export const DEMO_SESSION_KEY = 'birdex.demo-session.v1';
export const DEMO_OBSERVER_NAME = 'Explorador BirdEx';

/** Contrato de navegación. La implementación demo no autentica ni protege datos. */
export interface SessionAccess {
  readonly isActive: Signal<boolean>;
  readonly isAdmin?: Signal<boolean>;
  end(): void | Promise<void>;
}

export const SESSION_ACCESS = new InjectionToken<SessionAccess>('SessionAccess', {
  providedIn: 'root',
  factory: () =>
    inject(APP_ENVIRONMENT).mode === 'real' ? inject(AuthService) : inject(DemoSessionService),
});

@Injectable({ providedIn: 'root' })
export class DemoSessionService implements SessionAccess {
  private readonly environment = inject(APP_ENVIRONMENT);
  readonly adminDemoEnabled =
    !this.environment.production &&
    this.environment.mode === 'demo' &&
    this.environment.adminDemoEnabled;
  private readonly document = inject(DOCUMENT);
  private readonly active = signal(false);
  private readonly admin = signal(false);
  private readonly available = signal(true);
  readonly isActive = this.active.asReadonly();
  readonly isAdmin = this.admin.asReadonly();
  readonly storageAvailable = this.available.asReadonly();

  constructor() {
    if (this.environment.production || this.environment.mode !== 'demo') return;
    try {
      const storage = this.document.defaultView?.sessionStorage;
      if (!storage) throw new Error('unavailable');
      const mode = storage.getItem(DEMO_SESSION_KEY);
      this.active.set(mode === 'active' || (mode === 'admin' && this.adminDemoEnabled));
      this.admin.set(mode === 'admin' && this.adminDemoEnabled);
    } catch {
      this.available.set(false);
    }
  }

  start(mode: 'observer' | 'admin' = 'observer'): void {
    if (this.environment.production || this.environment.mode !== 'demo')
      throw new Error('La sesion demo solo esta disponible en un entorno demo de desarrollo.');
    if (mode === 'admin' && !this.adminDemoEnabled) {
      throw new Error('El administrador de demostración no está disponible en producción.');
    }
    this.active.set(true);
    this.admin.set(mode === 'admin');
    try {
      const storage = this.document.defaultView?.sessionStorage;
      if (!storage) throw new Error('unavailable');
      storage.setItem(DEMO_SESSION_KEY, mode === 'admin' ? 'admin' : 'active');
      this.available.set(true);
    } catch {
      this.available.set(false);
    }
  }

  end(): void {
    this.active.set(false);
    this.admin.set(false);
    try {
      const storage = this.document.defaultView?.sessionStorage;
      if (!storage) throw new Error('unavailable');
      storage.removeItem(DEMO_SESSION_KEY);
      this.available.set(true);
    } catch {
      this.available.set(false);
    }
  }
}
