import {
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { authConfiguration } from '../auth/auth.config.js';
import { UUID } from '../auth/jwt-verifier.js';

/** Backend-only REST client. Never returns provider payloads, keys or links. */
@Injectable()
export class SupabaseAdminService {
  private config(inviting = false) {
    const config = authConfiguration();
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!key || !/^sb_secret_[A-Za-z0-9_-]+$/.test(key))
      throw new ServiceUnavailableException(
        'Falta SUPABASE_SECRET_KEY en el backend.',
      );
    const redirect = process.env.ADMIN_INVITE_REDIRECT_URL;
    if (inviting && (process.env.ADMIN_INVITES_ENABLED !== 'true' || !redirect))
      throw new ServiceUnavailableException(
        'Las invitaciones requieren ADMIN_INVITES_ENABLED, SMTP y ADMIN_INVITE_REDIRECT_URL.',
      );
    if (inviting) {
      try {
        const url = new URL(redirect!);
        if (
          url.protocol !== 'https:' ||
          url.username ||
          url.password ||
          url.search ||
          url.hash ||
          url.pathname !== '/auth/callback'
        )
          throw Error();
      } catch {
        throw new ServiceUnavailableException(
          'ADMIN_INVITE_REDIRECT_URL debe ser un callback HTTPS válido.',
        );
      }
    }
    return { ...config, key, redirect };
  }
  available(inviting = false) {
    this.config(inviting);
  }
  private async request(
    path: string,
    method: string,
    body: unknown,
    inviting = false,
  ): Promise<Record<string, unknown>> {
    const config = this.config(inviting);
    let response: Response;
    try {
      response = await fetch(
        `${config.issuer}/${path}${inviting ? `?redirect_to=${encodeURIComponent(config.redirect!)}` : ''}`,
        {
          method,
          headers: {
            apikey: config.key,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(15000),
          redirect: 'error',
        },
      );
    } catch {
      throw new ServiceUnavailableException(
        'No se pudo confirmar la operación en Supabase Auth. Revisa el estado antes de reintentar.',
      );
    }
    if (!response.ok) {
      if (response.status === 422 || response.status === 409)
        throw new ConflictException(
          'Supabase Auth rechazó la cuenta o ya existe.',
        );
      throw new ServiceUnavailableException(
        'Supabase Auth no completó la operación. Revisa credencial administrativa, SMTP y registros del proveedor.',
      );
    }
    try {
      return (await response.json()) as Record<string, unknown>;
    } catch {
      throw new ServiceUnavailableException(
        'Supabase Auth devolvió una respuesta no válida.',
      );
    }
  }
  async invite(email: string) {
    const result = await this.request('invite', 'POST', { email }, true);
    if (typeof result['id'] !== 'string' || !UUID.test(result['id']))
      throw new ServiceUnavailableException(
        'No se pudo confirmar la identidad invitada.',
      );
    return result['id'];
  }
  async setEnabled(id: string, enabled: boolean) {
    if (!UUID.test(id)) throw new ConflictException('Identidad inválida.');
    await this.request(`admin/users/${id}`, 'PUT', {
      ban_duration: enabled ? 'none' : '876000h',
    });
  }
}
