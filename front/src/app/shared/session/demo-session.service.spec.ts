import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { DEMO_SESSION_KEY, DemoSessionService } from './demo-session.service';
import { APP_ENVIRONMENT } from '../config/app-environment';

describe('Demonstration navigation session', () => {
  let data: Map<string, string>;
  let storage: {
    getItem: ReturnType<typeof vi.fn>;
    setItem: ReturnType<typeof vi.fn>;
    removeItem: ReturnType<typeof vi.fn>;
  };
  let windowMock: Record<string, unknown>;
  beforeEach(() => {
    data = new Map([['unrelated', 'preserved']]);
    storage = {
      getItem: vi.fn((key: string) => data.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => {
        data.set(key, value);
      }),
      removeItem: vi.fn((key: string) => {
        data.delete(key);
      }),
    };
    windowMock = { sessionStorage: storage };
    Object.defineProperty(windowMock, 'localStorage', {
      get: () => {
        throw new Error('Must not access personal data');
      },
    });
    Object.defineProperty(windowMock, 'indexedDB', {
      get: () => {
        throw new Error('Must not access photos');
      },
    });
    TestBed.configureTestingModule({
      providers: [{ provide: DOCUMENT, useValue: { defaultView: windowMock } }],
    });
  });
  it('starts inactive, enters and leaves without touching unrelated or personal storage', () => {
    const session = TestBed.inject(DemoSessionService);
    expect(session.isActive()).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
    session.start();
    expect(session.isActive()).toBe(true);
    expect(data.get(DEMO_SESSION_KEY)).toBe('active');
    session.end();
    expect(session.isActive()).toBe(false);
    expect(data.has(DEMO_SESSION_KEY)).toBe(false);
    expect([...data]).toEqual([['unrelated', 'preserved']]);
    expect(storage.setItem).toHaveBeenCalledWith(DEMO_SESSION_KEY, 'active');
    expect(storage.removeItem).toHaveBeenCalledWith(DEMO_SESSION_KEY);
  });
  it('restores an active demo after reloading the same tab', () => {
    data.set(DEMO_SESSION_KEY, 'active');
    expect(TestBed.inject(DemoSessionService).isActive()).toBe(true);
  });
  it('starts an administrative demo, can return to observer mode, and exits without personal storage access', () => {
    const session = TestBed.inject(DemoSessionService);
    session.start('admin');
    expect(session.isAdmin()).toBe(true);
    expect(session.isActive()).toBe(true);
    expect(data.get(DEMO_SESSION_KEY)).toBe('admin');
    session.start('observer');
    expect(session.isAdmin()).toBe(false);
    expect(data.get(DEMO_SESSION_KEY)).toBe('active');
    session.start('admin');
    session.end();
    expect(session.isAdmin()).toBe(false);
    expect(data.has(DEMO_SESSION_KEY)).toBe(false);
    expect(data.get('unrelated')).toBe('preserved');
  });
  it('restores an administrative mode after reloading the same tab', () => {
    data.set(DEMO_SESSION_KEY, 'admin');
    const session = TestBed.inject(DemoSessionService);
    expect(session.isAdmin()).toBe(true);
    expect(session.isActive()).toBe(true);
  });
  it.each(['true', 'invalid', '{"token":"not-used"}'])(
    'ignores an unsupported navigation flag: %s',
    (value) => {
      data.set(DEMO_SESSION_KEY, value);
      expect(TestBed.inject(DemoSessionService).isActive()).toBe(false);
      expect(storage.setItem).not.toHaveBeenCalled();
    },
  );
  it('continues in memory if storage access is blocked', () => {
    Object.defineProperty(windowMock, 'sessionStorage', {
      get: () => {
        throw new DOMException('Denied', 'SecurityError');
      },
    });
    const session = TestBed.inject(DemoSessionService);
    expect(session.storageAvailable()).toBe(false);
    session.start();
    expect(session.isActive()).toBe(true);
    session.end();
    expect(session.isActive()).toBe(false);
    expect(session.storageAvailable()).toBe(false);
  });
  it('blocks stored and requested demo admin in production even with the flag enabled', () => {
    TestBed.overrideProvider(APP_ENVIRONMENT, {
      useValue: {
        production: true,
        mode: 'demo',
        apiBaseUrl: '',
        supabaseUrl: '',
        supabasePublishableKey: '',
        adminDemoEnabled: true,
      },
    });
    data.set(DEMO_SESSION_KEY, 'admin');
    const session = TestBed.inject(DemoSessionService);
    expect(session.adminDemoEnabled).toBe(false);
    expect(session.isActive()).toBe(false);
    expect(session.isAdmin()).toBe(false);
    expect(() => session.start('admin')).toThrow();
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(() => session.start()).toThrow();
    expect(session.isActive()).toBe(false);
    expect(session.isAdmin()).toBe(false);
  });
  it('handles a failed write without preventing demo navigation', () => {
    storage.setItem.mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    const session = TestBed.inject(DemoSessionService);
    session.start();
    expect(session.isActive()).toBe(true);
    expect(session.storageAvailable()).toBe(false);
    session.end();
    expect(session.isActive()).toBe(false);
  });
  it('allows explicitly enabled production observer demo but never administrator', () => {
    TestBed.overrideProvider(APP_ENVIRONMENT, {
      useValue: { production: true, mode: 'demo', demoAccessEnabled: true, adminDemoEnabled: true },
    });
    data.set(DEMO_SESSION_KEY, 'admin');
    const session = TestBed.inject(DemoSessionService);
    expect(session.isAdmin()).toBe(false);
    expect(session.isActive()).toBe(false);
    expect(() => session.start('admin')).toThrow();
    session.start();
    expect(session.isActive()).toBe(true);
    expect(session.isAdmin()).toBe(false);
    session.end();
    expect(session.isActive()).toBe(false);
    expect(data.get('unrelated')).toBe('preserved');
  });
  it('restores an explicitly enabled production observer session', () => {
    TestBed.overrideProvider(APP_ENVIRONMENT, {
      useValue: {
        production: true,
        mode: 'demo',
        demoAccessEnabled: true,
        adminDemoEnabled: false,
      },
    });
    data.set(DEMO_SESSION_KEY, 'active');
    expect(TestBed.inject(DemoSessionService).isActive()).toBe(true);
  });
});
