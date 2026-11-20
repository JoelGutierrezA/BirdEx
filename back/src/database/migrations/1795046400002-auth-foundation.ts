import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AuthFoundation1795046400002 implements MigrationInterface {
  readonly name = 'AuthFoundation1795046400002';
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE app.legal_documents (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        kind varchar(7) NOT NULL CHECK(kind IN ('terms','privacy')),
        version varchar(64) NOT NULL, locale varchar(10) NOT NULL DEFAULT 'es-CL',
        content jsonb NOT NULL CHECK(jsonb_typeof(content)='object'),
        content_hash varchar(64) NOT NULL CHECK(content_hash ~ '^[a-f0-9]{64}$'),
        status varchar(9) NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
        effective_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE(kind,version,locale),
        CHECK(status='draft' OR (effective_at IS NOT NULL AND version NOT ILIKE '%draft%'))
      );
      CREATE UNIQUE INDEX one_published_document_per_kind ON app.legal_documents(kind,locale) WHERE status='published';
      CREATE FUNCTION app.protect_legal_document() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $body$
        BEGIN
          IF TG_OP<>'DELETE' THEN NEW.content_hash=encode(sha256(convert_to(NEW.content::text,'UTF8')),'hex'); END IF;
          IF TG_OP<>'INSERT' AND OLD.status <> 'draft' THEN
            IF TG_OP='UPDATE' AND OLD.status='published' AND NEW.status='archived'
              AND (to_jsonb(NEW)-'status')=(to_jsonb(OLD)-'status') THEN RETURN NEW; END IF;
            RAISE EXCEPTION 'Published legal documents are immutable';
          END IF;
          IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
        END;
      $body$;
      REVOKE ALL ON FUNCTION app.protect_legal_document() FROM PUBLIC;
      CREATE TRIGGER protect_legal_document BEFORE INSERT OR UPDATE OR DELETE ON app.legal_documents
        FOR EACH ROW EXECUTE FUNCTION app.protect_legal_document();
      CREATE TABLE app.user_document_events (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES app.users(id) ON DELETE RESTRICT,
        document_id uuid NOT NULL REFERENCES app.legal_documents(id) ON DELETE RESTRICT,
        event_type varchar(24) NOT NULL CHECK(event_type IN ('terms_accepted','privacy_acknowledged')),
        occurred_at timestamptz NOT NULL DEFAULT now(),
        channel varchar(32) NOT NULL DEFAULT 'registration',
        UNIQUE(user_id,document_id,event_type)
      );
      CREATE INDEX document_events_document_idx ON app.user_document_events(document_id);
      ALTER TABLE app.user_document_events ENABLE ROW LEVEL SECURITY;
      ALTER TABLE app.user_document_events FORCE ROW LEVEL SECURITY;
      CREATE POLICY document_events_owner_read ON app.user_document_events FOR SELECT TO birdex_runtime
        USING(user_id::text=nullif(current_setting('birdex.user_id',true),''));
      CREATE POLICY document_events_owner_insert ON app.user_document_events FOR INSERT TO birdex_runtime
        WITH CHECK(user_id::text=nullif(current_setting('birdex.user_id',true),'')
          AND EXISTS(SELECT 1 FROM app.legal_documents d WHERE d.id=document_id AND d.status='published'
            AND d.effective_at<=now() AND ((d.kind='terms' AND event_type='terms_accepted')
              OR (d.kind='privacy' AND event_type='privacy_acknowledged'))));
      GRANT SELECT ON app.legal_documents,app.user_document_events TO birdex_runtime;
      GRANT INSERT(user_id,document_id,event_type) ON app.user_document_events TO birdex_runtime;
      GRANT UPDATE(status) ON app.users TO birdex_runtime;
      DROP POLICY owner_update ON app.users;
      CREATE POLICY owner_update ON app.users FOR UPDATE TO birdex_runtime
        USING(id::text=nullif(current_setting('birdex.user_id',true),'') AND status IN ('pending_legal','active'))
        WITH CHECK(id::text=nullif(current_setting('birdex.user_id',true),'') AND
          (status='pending_legal' OR (status='active' AND
            (SELECT count(DISTINCT d.kind) FROM app.legal_documents d JOIN app.user_document_events e
              ON e.document_id=d.id WHERE e.user_id=users.id AND d.status='published'
              AND d.effective_at<=now())=2)));
      CREATE TABLE app.auth_session_revocations (
        session_id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES app.users(id) ON DELETE RESTRICT,
        expires_at timestamptz NOT NULL, revoked_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX auth_session_revocations_user_idx ON app.auth_session_revocations(user_id);
      ALTER TABLE app.auth_session_revocations ENABLE ROW LEVEL SECURITY;
      ALTER TABLE app.auth_session_revocations FORCE ROW LEVEL SECURITY;
      CREATE POLICY session_owner_read ON app.auth_session_revocations FOR SELECT TO birdex_runtime
        USING(user_id::text=nullif(current_setting('birdex.user_id',true),''));
      CREATE POLICY session_owner_insert ON app.auth_session_revocations FOR INSERT TO birdex_runtime
        WITH CHECK(user_id::text=nullif(current_setting('birdex.user_id',true),''));
      GRANT SELECT ON app.auth_session_revocations TO birdex_runtime;
      GRANT INSERT(session_id,user_id,expires_at) ON app.auth_session_revocations TO birdex_runtime;
      REVOKE ALL ON app.legal_documents,app.user_document_events,app.auth_session_revocations FROM PUBLIC,anon,authenticated;
    `);
  }
  down(): Promise<void> {
    return Promise.reject(
      new Error(
        'Auth rollback requires a separately reviewed data-preserving migration.',
      ),
    );
  }
}
