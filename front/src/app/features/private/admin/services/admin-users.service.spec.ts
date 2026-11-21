import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../../shared/auth/auth.service';
import { APP_ENVIRONMENT } from '../../../../shared/config/app-environment';
import { AdminUsersService } from './admin-users.service';
import { provideRouter } from '@angular/router';
describe('Administrative transport in demonstration', () => {
  it('rejects real user operations before any fetch even when a stored flag claims admin', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    try {
      TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          {
            provide: APP_ENVIRONMENT,
            useValue: {
              production: true,
              mode: 'demo',
              demoAccessEnabled: true,
              adminDemoEnabled: false,
            },
          },
        ],
      });
      const api = TestBed.inject(AdminUsersService);
      await expect(api.list({ q: '', role: '', status: '', page: 1 })).rejects.toThrow(
        'administradora real',
      );
      await expect(
        api.create({
          username: 'Ave',
          publicName: 'Ave',
          role: 'administrador',
          status: 'active',
          email: 'ave@example.test',
        }),
      ).rejects.toThrow();
      expect(TestBed.inject(AuthService).identity()).toBeNull();
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
