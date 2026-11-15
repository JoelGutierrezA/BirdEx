import { DOCUMENT } from '@angular/common';
import { Injectable, InjectionToken, Signal, inject, signal } from '@angular/core';

export const DEMO_SESSION_KEY = 'birdex.demo-session.v1';
export const DEMO_OBSERVER_NAME = 'Explorador BirdEx';

/** Contrato de navegación. La implementación demo no autentica ni protege datos. */
export interface SessionAccess {
  readonly isActive: Signal<boolean>;
  end(): void | Promise<void>;
}

export const SESSION_ACCESS = new InjectionToken<SessionAccess>('SessionAccess', {
  providedIn: 'root',
  factory: () => inject(DemoSessionService),
});

@Injectable({ providedIn: 'root' })
export class DemoSessionService implements SessionAccess {
  private readonly document = inject(DOCUMENT);
  private readonly active = signal(false);
  private readonly available = signal(true);
  readonly isActive = this.active.asReadonly();
  readonly storageAvailable = this.available.asReadonly();

  constructor() {
    try {
      const storage = this.document.defaultView?.sessionStorage;
      if (!storage) throw new Error('unavailable');
      this.active.set(storage.getItem(DEMO_SESSION_KEY) === 'active');
    } catch {
      this.available.set(false);
    }
  }

  start(): void {
    this.active.set(true);
    try {
      const storage = this.document.defaultView?.sessionStorage;
      if (!storage) throw new Error('unavailable');
      storage.setItem(DEMO_SESSION_KEY, 'active');
      this.available.set(true);
    } catch {
      this.available.set(false);
    }
  }

  end(): void {
    this.active.set(false);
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
