import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, createHmac, randomUUID } from 'node:crypto';
import { isVerifiedIdentity, type AuthIdentity } from './jwt-verifier.js';

/** Short-lived operation capability, separate from the PostgreSQL runtime credential. */
@Injectable()
export class AdminRequestSigner {
  sign(
    identity: AuthIdentity,
    transaction: string,
    operation: string,
    target: string | null,
    payload: string,
  ) {
    const now = Math.floor(Date.now() / 1000);
    if (
      !isVerifiedIdentity(identity) ||
      identity.issuedAt === undefined ||
      identity.expiresAt <= now
    )
      throw new UnauthorizedException(
        'La operación requiere una identidad verificada y vigente.',
      );
    if (!/^\d+$/.test(transaction))
      throw new ServiceUnavailableException(
        'No se pudo vincular la operación a su transacción.',
      );
    const key = process.env.ADMIN_DATABASE_SIGNING_KEY;
    if (!key || !/^[a-f0-9]{64}$/i.test(key))
      throw new ServiceUnavailableException(
        'Falta ADMIN_DATABASE_SIGNING_KEY válida en el backend.',
      );
    const assertion = JSON.stringify({
      v: 1,
      sub: identity.id,
      sid: identity.sessionId,
      iat: identity.issuedAt,
      jwtExp: identity.expiresAt,
      exp: Math.min(now + 30, identity.expiresAt),
      nonce: randomUUID(),
      tx: transaction,
      operation,
      target: target?.toLowerCase() ?? null,
      payloadHash: createHash('sha256').update(payload, 'utf8').digest('hex'),
    });
    return {
      assertion,
      signature: createHmac('sha256', Buffer.from(key, 'hex'))
        .update(assertion, 'utf8')
        .digest('hex'),
    };
  }
}
