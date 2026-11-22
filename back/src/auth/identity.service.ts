import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, type QueryRunner } from 'typeorm';
import { UUID, type AuthIdentity } from './jwt-verifier.js';
import { registrationBlockers } from './registration-readiness.js';

export function objectBody(
  value: unknown,
  allowed: string[],
): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).some((k) => !allowed.includes(k))
  )
    throw new BadRequestException('Campos no autorizados.');
  return value as Record<string, unknown>;
}
interface DocumentRow {
  id: string;
  kind: 'terms' | 'privacy';
  version: string;
  content_hash: string;
  content: unknown;
}
interface UserRow {
  id: string;
  username: string;
  status: string;
  role_code: 'usuario' | 'administrador';
}
function validLegalContent(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const doc = value as Record<string, unknown>;
  return (
    typeof doc['title'] === 'string' &&
    typeof doc['introduction'] === 'string' &&
    Array.isArray(doc['sections']) &&
    doc['sections'].length > 0 &&
    doc['sections'].every((section: unknown) => {
      if (!section || typeof section !== 'object') return false;
      const item = section as Record<string, unknown>;
      return (
        typeof item['title'] === 'string' &&
        Array.isArray(item['paragraphs']) &&
        item['paragraphs'].every((p) => typeof p === 'string')
      );
    })
  );
}
export const ROLE_PERMISSIONS = {
  usuario: [
    'profile:own',
    'preferences:own',
    'sightings:own',
    'collections:own',
  ],
  administrador: [
    'profile:own',
    'preferences:own',
    'sightings:own',
    'collections:own',
    'catalog:manage',
    'users:manage',
    'locations:manage',
    'publications:moderate',
    'admin:read',
  ],
} as const;

@Injectable()
export class IdentityService {
  constructor(private readonly source: DataSource) {}
  private available() {
    if (!this.source.isInitialized)
      throw new ServiceUnavailableException(
        'La base de datos no está disponible.',
      );
  }

  async transaction<T>(
    identity: AuthIdentity,
    operation: (runner: QueryRunner) => Promise<T>,
  ): Promise<T> {
    this.available();
    const runner = this.source.createQueryRunner();
    try {
      await runner.connect();
      await runner.startTransaction();
      await runner.query("SELECT set_config('birdex.user_id',$1,true)", [
        identity.id,
      ]);
      const [revocation]: { revoked: boolean }[] = await runner.query(
        'SELECT EXISTS(SELECT 1 FROM app.auth_session_revocations WHERE session_id=$1) AS revoked',
        [identity.sessionId],
      );
      if (revocation.revoked)
        throw new UnauthorizedException('La sesión fue cerrada.');
      if (identity.issuedAt !== undefined) {
        const [cutoff]: { revoked: boolean }[] = await runner.query(
          'SELECT app.session_cutoff_revoked($1) AS revoked',
          [identity.issuedAt],
        );
        if (cutoff.revoked)
          throw new UnauthorizedException(
            'Inicia una sesión nueva para continuar.',
          );
      }
      const result = await operation(runner);
      await runner.commitTransaction();
      return result;
    } catch (error) {
      if (runner.isTransactionActive) await runner.rollbackTransaction();
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof ConflictException ||
        error instanceof UnauthorizedException ||
        error instanceof ServiceUnavailableException ||
        error instanceof NotFoundException
      )
        throw error;
      if ((error as { code?: string })?.code === '23505')
        throw new ConflictException('El nombre de usuario no está disponible.');
      throw new ServiceUnavailableException(
        'No se pudo completar la operación de identidad.',
      );
    } finally {
      await runner.release();
    }
  }

  private async documents(runner?: QueryRunner): Promise<DocumentRow[]> {
    this.available();
    const documents: DocumentRow[] = await (runner ?? this.source)
      .query(`SELECT id,kind,version,content_hash,content FROM app.legal_documents
      WHERE status='published' AND effective_at<=now() AND locale='es-CL' ORDER BY kind`);
    if (
      documents.some(
        (d) =>
          !validLegalContent(d.content) ||
          /draft|review|candidate|borrador/i.test(d.version) ||
          /\{\{[^{}]*\}\}/.test(JSON.stringify(d.content)),
      )
    )
      throw new ServiceUnavailableException(
        'Los documentos legales publicados requieren un formato válido.',
      );
    return documents;
  }
  async policy() {
    const documents = await this.documents();
    const [fk]: { linked: boolean }[] = await this.source.query(
      "SELECT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='users_supabase_auth_fk' AND conrelid='app.users'::regclass AND convalidated) AS linked",
    );
    const blockers = await registrationBlockers();
    if (documents.length !== 2)
      blockers.unshift(
        'Publicar versiones legales definitivas de Términos y Privacidad (es-CL).',
      );
    if (!fk.linked)
      blockers.unshift(
        'Validar la relación users_supabase_auth_fk entre PostgreSQL y Supabase Auth.',
      );
    return {
      registrationEnabled: blockers.length === 0,
      reason: blockers.length ? blockers.join(' ') : null,
      documents: documents.map((d) => ({
        id: d.id,
        kind: d.kind,
        version: d.version,
        hash: d.content_hash,
      })),
    };
  }
  async legal(kind: string) {
    if (!['terms', 'privacy'].includes(kind)) throw new BadRequestException();
    const doc = (await this.documents()).find((d) => d.kind === kind);
    if (!doc)
      throw new ConflictException(
        'Documento definitivo pendiente de publicación.',
      );
    return {
      id: doc.id,
      kind: doc.kind,
      version: doc.version,
      hash: doc.content_hash,
      content: doc.content,
    };
  }
  async bootstrap(identity: AuthIdentity, input: unknown) {
    objectBody(input, []);
    return this.transaction(identity, async (runner) => {
      const [fk]: { linked: boolean }[] = await runner.query(
        "SELECT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='users_supabase_auth_fk' AND conrelid='app.users'::regclass AND convalidated) AS linked",
      );
      if (!fk.linked)
        throw new ServiceUnavailableException(
          'El registro de BirdEx todavía no está habilitado.',
        );
      const [existing]: UserRow[] = await runner.query(
        'SELECT id,username,status,role_code FROM app.users WHERE id=$1 FOR UPDATE',
        [identity.id],
      );
      if (existing?.status === 'active')
        return this.identityDto(runner, existing);
      if (existing && existing.status !== 'pending_legal')
        throw new ForbiddenException('La cuenta no está habilitada.');
      if (!existing) {
        const blockers = await registrationBlockers();
        if (blockers.length)
          throw new ServiceUnavailableException(blockers.join(' '));
      }
      const documents = await this.documents(runner);
      if (documents.length !== 2)
        throw new ConflictException(
          'El registro requiere documentos legales definitivos publicados.',
        );
      const registration = objectBody(
        identity.metadata['birdex_registration'],
        ['username', 'terms', 'privacy'],
      );
      if (
        typeof registration['username'] !== 'string' ||
        !/^[A-Za-z0-9_]{3,40}$/.test(registration['username'])
      )
        throw new BadRequestException(
          'Completa el nombre de usuario: 3–40 letras, números o guion bajo.',
        );
      for (const doc of documents) {
        const confirmation = objectBody(registration[doc.kind], [
          'id',
          'hash',
          'accepted',
        ]);
        if (
          confirmation['id'] !== doc.id ||
          confirmation['hash'] !== doc.content_hash ||
          confirmation['accepted'] !== true
        )
          throw new ConflictException(
            'Debes confirmar las versiones legales vigentes.',
          );
      }
      await runner.query(
        "INSERT INTO app.users(id,username,role_code) VALUES($1,$2,'usuario') ON CONFLICT(id) DO NOTHING",
        [identity.id, registration['username']],
      );
      await runner.query(
        'INSERT INTO app.profiles(user_id,public_name) VALUES($1,$2) ON CONFLICT(user_id) DO NOTHING',
        [identity.id, registration['username']],
      );
      await runner.query(
        'INSERT INTO app.user_preferences(user_id) VALUES($1) ON CONFLICT(user_id) DO NOTHING',
        [identity.id],
      );
      for (const doc of documents)
        await runner.query(
          'INSERT INTO app.user_document_events(user_id,document_id,event_type) VALUES($1,$2,$3) ON CONFLICT(user_id,document_id,event_type) DO NOTHING',
          [
            identity.id,
            doc.id,
            doc.kind === 'terms' ? 'terms_accepted' : 'privacy_acknowledged',
          ],
        );
      await runner.query(
        "UPDATE app.users SET status='active' WHERE id=$1 AND status='pending_legal'",
        [identity.id],
      );
      const [user]: UserRow[] = await runner.query(
        'SELECT id,username,status,role_code FROM app.users WHERE id=$1',
        [identity.id],
      );
      if (user?.status !== 'active')
        throw new ForbiddenException('No se pudo habilitar la cuenta.');
      return this.identityDto(runner, user);
    });
  }
  private async active(runner: QueryRunner, id: string) {
    const [user]: UserRow[] = await runner.query(
      'SELECT id,username,status,role_code FROM app.users WHERE id=$1',
      [id],
    );
    if (!user)
      throw new ConflictException('Completa el registro de tu cuenta.');
    if (user.status !== 'active')
      throw new ForbiddenException('La cuenta no está habilitada.');
    return user;
  }
  private async identityDto(runner: QueryRunner, user: UserRow) {
    const [profile]: Record<string, unknown>[] = await runner.query(
      'SELECT public_name,bio,avatar_asset_id,country_code,admin_area_id,visibility FROM app.profiles WHERE user_id=$1',
      [user.id],
    );
    const [preferences]: Record<string, unknown>[] = await runner.query(
      'SELECT default_admin_area_id,default_sighting_visibility,default_location_mode FROM app.user_preferences WHERE user_id=$1',
      [user.id],
    );
    return {
      id: user.id,
      username: user.username,
      role: user.role_code,
      status: user.status,
      permissions: ROLE_PERMISSIONS[user.role_code],
      profile: profile
        ? {
            publicName: profile['public_name'],
            bio: profile['bio'],
            avatarAssetId: profile['avatar_asset_id'],
            countryCode: profile['country_code'],
            adminAreaId: profile['admin_area_id'],
            visibility: profile['visibility'],
          }
        : null,
      preferences: preferences
        ? {
            defaultAdminAreaId: preferences['default_admin_area_id'],
            defaultSightingVisibility:
              preferences['default_sighting_visibility'],
            defaultLocationMode: preferences['default_location_mode'],
          }
        : null,
    };
  }
  me(identity: AuthIdentity) {
    return this.transaction(identity, async (runner) =>
      this.identityDto(runner, await this.active(runner, identity.id)),
    );
  }
  async profile(identity: AuthIdentity, input: unknown) {
    const body = objectBody(input, ['publicName', 'bio', 'visibility']);
    if (
      typeof body['publicName'] !== 'string' ||
      body['publicName'].trim().length < 1 ||
      body['publicName'].length > 100 ||
      (body['bio'] !== null && typeof body['bio'] !== 'string') ||
      (typeof body['bio'] === 'string' && body['bio'].length > 1000) ||
      !['private', 'public'].includes(String(body['visibility']))
    )
      throw new BadRequestException('Perfil inválido.');
    const publicName = body['publicName'].trim();
    return this.transaction(identity, async (runner) => {
      const user = await this.active(runner, identity.id);
      await runner.query(
        'UPDATE app.profiles SET public_name=$2,bio=$3,visibility=$4 WHERE user_id=$1',
        [identity.id, publicName, body['bio'], body['visibility']],
      );
      return this.identityDto(runner, user);
    });
  }
  async preferences(identity: AuthIdentity, input: unknown) {
    const body = objectBody(input, [
      'defaultAdminAreaId',
      'defaultSightingVisibility',
      'defaultLocationMode',
    ]);
    if (
      !(
        body['defaultAdminAreaId'] === null ||
        (typeof body['defaultAdminAreaId'] === 'string' &&
          UUID.test(body['defaultAdminAreaId']))
      ) ||
      !['private', 'public'].includes(
        String(body['defaultSightingVisibility']),
      ) ||
      !['hidden', 'approximate'].includes(String(body['defaultLocationMode']))
    )
      throw new BadRequestException('Preferencias inválidas.');
    return this.transaction(identity, async (runner) => {
      const user = await this.active(runner, identity.id);
      await runner.query(
        'UPDATE app.user_preferences SET default_admin_area_id=$2,default_sighting_visibility=$3,default_location_mode=$4 WHERE user_id=$1',
        [
          identity.id,
          body['defaultAdminAreaId'],
          body['defaultSightingVisibility'],
          body['defaultLocationMode'],
        ],
      );
      return this.identityDto(runner, user);
    });
  }
  logout(identity: AuthIdentity) {
    return this.transaction(identity, async (runner) => {
      await runner.query(
        'INSERT INTO app.auth_session_revocations(session_id,user_id,expires_at) SELECT $1,id,to_timestamp($3) FROM app.users WHERE id=$2 ON CONFLICT(session_id) DO NOTHING',
        [identity.sessionId, identity.id, identity.expiresAt],
      );
      return { signedOut: true };
    });
  }
}
