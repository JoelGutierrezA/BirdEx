import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { IdentityService } from '../auth/identity.service.js';
import type { AuthIdentity } from '../auth/jwt-verifier.js';
import {
  UserInputDto,
  UserListDto,
  userId,
  statusInput,
} from './admin-users.dto.js';
import { SupabaseAdminService } from './supabase-admin.service.js';
import { AdminRequestSigner } from '../auth/admin-request-signer.js';

export interface AdminUser {
  id: string;
  username: string;
  publicName: string;
  role: 'usuario' | 'administrador';
  status: string;
  createdAt: string;
  discoveredCount: number | null;
  sightingCount: number | null;
}
@Injectable()
export class AdminUsersService {
  constructor(
    private readonly identities: IdentityService,
    private readonly provider: SupabaseAdminService,
    private readonly signer: AdminRequestSigner,
  ) {}
  private async providerAction<T>(
    identity: AuthIdentity,
    id: string | null,
    operation: string,
    action: () => Promise<T>,
  ): Promise<T> {
    try {
      return await action();
    } catch (error) {
      try {
        await this.execute(identity, 'provider_failure', id, { operation });
      } catch {
        /* preserve the original provider error without logging private payloads */
      }
      throw error;
    }
  }
  private async execute<T>(
    identity: AuthIdentity,
    operation: string,
    id: string | null,
    payload: unknown = {},
  ): Promise<T> {
    return this.identities.transaction(identity, async (runner) => {
      try {
        const payloadText = JSON.stringify(payload);
        const [transaction]: { id: string }[] = await runner.query(
          'SELECT pg_current_xact_id()::text AS id',
        );
        const signed = this.signer.sign(
          identity,
          transaction.id,
          operation,
          id,
          payloadText,
        );
        const [row]: { result: T }[] = await runner.query(
          'SELECT app.admin_users($1,$2,$3,$4,$5) AS result',
          [operation, id, payloadText, signed.assertion, signed.signature],
        );
        return row.result;
      } catch (error) {
        const code = (error as { code?: string }).code;
        if (code === '23505')
          throw new ConflictException(
            'El nombre de usuario no está disponible.',
          );
        if (code === 'P0002')
          throw new NotFoundException('Usuario no encontrado.');
        if (code === '42501')
          throw new ForbiddenException(
            'Se requiere una cuenta administradora activa.',
          );
        if (code === '23514')
          throw new ConflictException(
            'No se puede modificar esa cuenta: protege tu cuenta, el último administrador y las eliminaciones pendientes.',
          );
        throw error;
      }
    });
  }
  list(identity: AuthIdentity, query: unknown) {
    return this.execute<{
      items: AdminUser[];
      total: number;
      page: number;
      limit: number;
    }>(identity, 'list', null, UserListDto.parse(query));
  }
  get(identity: AuthIdentity, id: string) {
    return this.execute<AdminUser>(identity, 'get', userId(id));
  }
  edit(identity: AuthIdentity, id: string, input: unknown) {
    return this.execute<AdminUser>(
      identity,
      'edit',
      userId(id),
      UserInputDto.parse(input),
    );
  }
  async create(identity: AuthIdentity, input: unknown) {
    const value = UserInputDto.parse(input, true);
    if (!('email' in value)) throw new ConflictException();
    this.provider.available(true);
    // Verify real administrator and username before sending external mail.
    await this.execute(identity, 'check_username', null, {
      username: value.username,
    });
    const id = await this.providerAction(identity, null, 'invite', () =>
      this.provider.invite(value.email),
    );
    try {
      const user = await this.execute<AdminUser>(identity, 'create', id, {
        ...value,
        status: 'pending_legal',
      });
      if (value.status === 'suspended')
        return await this.status(identity, id, { status: 'suspended' });
      return user;
    } catch (error) {
      // Never delete an identity on ambiguous DB commit; leave it unable to access BirdEx.
      try {
        await this.provider.setEnabled(id, false);
      } catch {
        /* operation still returns failure */
      }
      if (error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException(
        'La invitación se envió, pero no se completó el alta de BirdEx. Requiere conciliación administrativa antes de reintentar.',
      );
    }
  }
  async status(identity: AuthIdentity, id: string, input: unknown) {
    userId(id);
    const status = statusInput(input);
    this.provider.available();
    if (status === 'suspended') {
      const user = await this.execute<AdminUser>(identity, 'status', id, {
        status,
      });
      // DB denies access immediately, including when the provider is unavailable.
      await this.providerAction(identity, id, 'suspend', () =>
        this.provider.setEnabled(id, false),
      );
      return user;
    }
    const existing = await this.get(identity, id);
    if (['deleting', 'deleted'].includes(existing.status))
      throw new ConflictException('La cuenta está pendiente de eliminación.');
    await this.providerAction(identity, id, 'activate', () =>
      this.provider.setEnabled(id, true),
    );
    return this.execute<AdminUser>(identity, 'status', id, { status });
  }
  async remove(identity: AuthIdentity, id: string) {
    userId(id);
    this.provider.available();
    const user = await this.execute<AdminUser>(identity, 'delete', id);
    await this.providerAction(identity, id, 'delete_pending', () =>
      this.provider.setEnabled(id, false),
    );
    return {
      user,
      deletion: 'pending' as const,
      message:
        'Eliminación pendiente. Cuenta bloqueada; se conservan sus dependencias para limpieza controlada.',
    };
  }
}
