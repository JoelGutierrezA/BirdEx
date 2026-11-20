import type { ExecutionContext } from '@nestjs/common';
import { AuthGuard, AdministratorGuard } from './auth.guard.js';
import type { JwtVerifier } from './jwt-verifier.js';
import type { IdentityService } from './identity.service.js';
describe('Backend identity and administrator gates', () => {
  it('never accepts a missing or simply decoded bearer', async () => {
    const verify = vi.fn().mockRejectedValue(new Error('invalid signature'));
    const guard = new AuthGuard({ verify } as unknown as JwtVerifier);
    for (const header of [undefined, 'Basic abc', 'Bearer fake']) {
      const context = {
        switchToHttp: () => ({
          getRequest: () => ({ headers: { authorization: header } }),
        }),
      } as unknown as ExecutionContext;
      await expect(guard.canActivate(context)).rejects.toBeDefined();
    }
    expect(verify).not.toHaveBeenCalled();
  });
  it('uses database role checks rather than a requested browser role', async () => {
    const me = vi.fn().mockResolvedValue({ role: 'usuario' });
    const guard = new AdministratorGuard({ me } as unknown as IdentityService);
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({
          identity: { id: 'verified' },
          role: 'administrador',
        }),
      }),
    } as unknown as ExecutionContext;
    await expect(guard.canActivate(context)).rejects.toMatchObject({
      status: 403,
    });
    me.mockResolvedValue({ role: 'administrador' });
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });
});
