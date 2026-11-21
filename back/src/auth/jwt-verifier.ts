import {
  Injectable,
  UnauthorizedException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { authConfiguration } from './auth.config.js';

export const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export interface AuthIdentity {
  id: string;
  sessionId: string;
  expiresAt: number;
  issuedAt?: number;
  metadata: Record<string, unknown>;
}
// Provenance is process-local and cannot be manufactured by JSON, headers or SQL.
const verifiedIdentities = new WeakSet<AuthIdentity>();
export function isVerifiedIdentity(identity: AuthIdentity): boolean {
  return verifiedIdentities.has(identity);
}

@Injectable()
export class JwtVerifier {
  private jwks?: ReturnType<typeof createRemoteJWKSet>;
  async verify(token: string): Promise<AuthIdentity> {
    const config = authConfiguration();
    try {
      this.jwks ??= createRemoteJWKSet(
        new URL(`${config.issuer}/.well-known/jwks.json`),
        { timeoutDuration: 5000, cooldownDuration: 30000, cacheMaxAge: 600000 },
      );
      const { payload } = await jwtVerify(token, this.jwks, {
        algorithms: ['ES256', 'RS256'],
        issuer: config.issuer,
        audience: config.audience,
        requiredClaims: ['sub', 'exp', 'iat', 'session_id'],
      });
      if (
        typeof payload.sub !== 'string' ||
        !UUID.test(payload.sub) ||
        typeof payload.session_id !== 'string' ||
        !UUID.test(payload.session_id) ||
        payload.role !== 'authenticated' ||
        typeof payload.exp !== 'number' ||
        typeof payload.iat !== 'number'
      )
        throw Error();
      let response: Response;
      try {
        response = await fetch(`${config.issuer}/user`, {
          headers: { Authorization: `Bearer ${token}`, apikey: config.key },
          signal: AbortSignal.timeout(5000),
        });
      } catch {
        throw new ServiceUnavailableException(
          'No se pudo verificar la sesión con Supabase.',
        );
      }
      if (response.status >= 500)
        throw new ServiceUnavailableException(
          'Supabase Auth no está disponible.',
        );
      if (!response.ok) throw Error();
      const user = (await response.json()) as {
        id?: string;
        email_confirmed_at?: string;
        user_metadata?: Record<string, unknown>;
      };
      if (user.id !== payload.sub || !user.email_confirmed_at) throw Error();
      const identity: AuthIdentity = Object.freeze({
        id: payload.sub,
        sessionId: payload.session_id,
        expiresAt: payload.exp,
        issuedAt: payload.iat,
        metadata: user.user_metadata ?? {},
      });
      verifiedIdentities.add(identity);
      return identity;
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      throw new UnauthorizedException(
        'Sesión inválida, expirada o correo sin confirmar.',
      );
    }
  }
}
