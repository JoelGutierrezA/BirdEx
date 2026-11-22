import { AuthService } from '../auth/auth.service';
import { DOCUMENT } from '@angular/common';
import { Injectable, InjectionToken, Signal, computed, inject, signal } from '@angular/core';
import { APP_ENVIRONMENT } from '../config/app-environment';
import { demoAccessAllowed } from './demo-access';

export const DEMO_SESSION_KEY = 'birdex.demo-session.v1';
export const DEMO_OBSERVER_NAME = 'Explorador BirdEx';
export type SessionType = 'real' | 'demo-observer' | 'demo-admin';

/** Contrato de navegación. La implementación demo no autentica ni protege datos. */
export interface SessionAccess {
  readonly type?: Signal<SessionType | null>;
  readonly isActive: Signal<boolean>;
  readonly isAdmin?: Signal<boolean>;
  end(): void | Promise<void>;
}

export const SESSION_ACCESS = new InjectionToken<SessionAccess>('SessionAccess', {
  providedIn: 'root',
  factory: () => {
    const demo = inject(DemoSessionService),
      auth = inject(AuthService);
    return {
      type: computed(() =>
        demo.isActive()
          ? demo.isAdmin()
            ? 'demo-admin'
            : 'demo-observer'
          : auth.isActive()
            ? 'real'
            : null,
      ),
      isActive: computed(() => demo.isActive() || auth.isActive()),
      isAdmin: computed(() => (demo.isActive() ? demo.isAdmin() : auth.isAdmin())),
      end: () => (demo.isActive() ? demo.end() : auth.end()),
    };
  },
});

@Injectable({ providedIn: 'root' })
export class DemoSessionService implements SessionAccess {
  private readonly environment = inject(APP_ENVIRONMENT);
  readonly adminDemoEnabled = demoAccessAllowed(this.environment);
  private readonly document = inject(DOCUMENT);
  private readonly active = signal(false);
  private readonly admin = signal(false);
  private readonly available = signal(true);
  readonly isActive = this.active.asReadonly();
  readonly isAdmin = this.admin.asReadonly();
  readonly storageAvailable = this.available.asReadonly();

  constructor() {
    if (!demoAccessAllowed(this.environment)) return;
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
    if (!demoAccessAllowed(this.environment))
      throw new Error('El acceso de demostración no está habilitado en este entorno.');
    if (mode === 'admin' && !this.adminDemoEnabled) {
      throw new Error('El administrador de demostración no está habilitado.');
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
