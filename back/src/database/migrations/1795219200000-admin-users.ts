import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Narrow backend-only operations; no Auth internals or Data API grants. */
export class AdminUsers1795219200000 implements MigrationInterface {
  readonly name = 'AdminUsers1795219200000';
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE audit.user_actions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        actor_id uuid NOT NULL, target_id uuid, action text NOT NULL,
        details jsonb NOT NULL DEFAULT '{}', occurred_at timestamptz NOT NULL DEFAULT now()
      );
      REVOKE ALL ON audit.user_actions FROM PUBLIC,anon,authenticated,birdex_runtime;
      -- The owner of the operation must be able to see the rows despite FORCE RLS.
      CREATE POLICY migrator_admin_operations ON app.users TO birdex_migrator USING(true) WITH CHECK(true);
      CREATE POLICY migrator_admin_operations ON app.profiles TO birdex_migrator USING(true) WITH CHECK(true);
      CREATE POLICY migrator_admin_operations ON app.user_preferences TO birdex_migrator USING(true) WITH CHECK(true);
      CREATE POLICY migrator_admin_operations ON app.user_document_events TO birdex_migrator USING(true) WITH CHECK(true);
      CREATE POLICY migrator_admin_session_read ON app.auth_session_revocations FOR SELECT TO birdex_migrator USING(true);
      -- Provisioned separately by the release owner; an empty key table fails closed.
      CREATE TABLE private.admin_request_key (
        singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
        signing_key bytea NOT NULL CHECK(octet_length(signing_key)=32)
      );
      REVOKE ALL ON private.admin_request_key FROM PUBLIC,anon,authenticated,birdex_runtime;
      -- RFC 2104 HMAC-SHA256 using native PostgreSQL sha256; no extension required.
      CREATE FUNCTION private.admin_request_mac(value text) RETURNS bytea
      LANGUAGE sql SET search_path=pg_catalog AS $body$
        WITH key AS (SELECT signing_key||decode(repeat('00',32),'hex') AS bytes FROM private.admin_request_key WHERE singleton),
        pads AS (SELECT decode(string_agg(lpad(to_hex(get_byte(bytes,i) # 54),2,'0'),'' ORDER BY i),'hex') AS inner_pad,
          decode(string_agg(lpad(to_hex(get_byte(bytes,i) # 92),2,'0'),'' ORDER BY i),'hex') AS outer_pad
          FROM key CROSS JOIN generate_series(0,63) AS i)
        SELECT sha256(outer_pad||sha256(inner_pad||convert_to(value,'UTF8'))) FROM pads
      $body$;
      REVOKE ALL ON FUNCTION private.admin_request_mac(text) FROM PUBLIC,anon,authenticated,birdex_runtime;
      CREATE TABLE private.user_access_cutoffs (
        user_id uuid PRIMARY KEY REFERENCES app.users(id) ON DELETE RESTRICT,
        invalid_before timestamptz NOT NULL DEFAULT now()
      );
      REVOKE ALL ON private.user_access_cutoffs FROM PUBLIC,anon,authenticated,birdex_runtime;
      CREATE FUNCTION app.session_cutoff_revoked(issued_at bigint) RETURNS boolean
      LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $body$
        SELECT EXISTS(SELECT 1 FROM private.user_access_cutoffs
          WHERE user_id::text=nullif(current_setting('birdex.user_id',true),'') AND to_timestamp(issued_at)<=invalid_before)
      $body$;
      REVOKE ALL ON FUNCTION app.session_cutoff_revoked(bigint) FROM PUBLIC,anon,authenticated;
      GRANT EXECUTE ON FUNCTION app.session_cutoff_revoked(bigint) TO birdex_runtime;
      CREATE FUNCTION app.admin_users(operation text,target uuid,payload_text text,assertion_text text,signature text)
      RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $body$
      DECLARE actor uuid; account app.users%ROWTYPE; answer jsonb; n integer; total integer;
        page_number integer; page_size integer; target_status text; payload jsonb; claims jsonb;
        expected bytea; provided bytea; difference integer := 0; seconds_now bigint; nonce uuid;
      BEGIN
        IF assertion_text IS NULL OR length(assertion_text)>4096 OR signature IS NULL OR signature !~ '^[a-f0-9]{64}$'
          OR payload_text IS NULL OR length(payload_text)>8192 THEN
          RAISE EXCEPTION 'Verified administrative request required' USING ERRCODE='42501'; END IF;
        expected := private.admin_request_mac(assertion_text);
        IF expected IS NULL THEN RAISE EXCEPTION 'Administrative signing key unavailable' USING ERRCODE='42501'; END IF;
        provided := decode(signature,'hex');
        -- Compare all bytes; never interpret unsigned claims as authority.
        FOR n IN 0..31 LOOP difference := difference | (get_byte(expected,n) # get_byte(provided,n)); END LOOP;
        IF difference<>0 THEN RAISE EXCEPTION 'Invalid administrative signature' USING ERRCODE='42501'; END IF;
        claims := assertion_text::jsonb; payload := payload_text::jsonb;
        seconds_now := floor(extract(epoch FROM clock_timestamp()));
        IF (claims->>'v') IS DISTINCT FROM '1' OR (claims->>'tx') IS DISTINCT FROM pg_current_xact_id()::text
          OR (claims->>'operation') IS DISTINCT FROM operation OR (claims->>'target') IS DISTINCT FROM target::text
          OR (claims->>'payloadHash') IS DISTINCT FROM encode(sha256(convert_to(payload_text,'UTF8')),'hex')
          OR (coalesce((claims->>'exp')::bigint,0)>seconds_now AND (claims->>'exp')::bigint<=seconds_now+30
            AND (claims->>'exp')::bigint<=coalesce((claims->>'jwtExp')::bigint,0)
            AND coalesce((claims->>'iat')::bigint,0)>0 AND (claims->>'iat')::bigint<=seconds_now+5) IS NOT TRUE
          THEN RAISE EXCEPTION 'Expired or mismatched administrative authorization' USING ERRCODE='42501'; END IF;
        actor := (claims->>'sub')::uuid; nonce := (claims->>'nonce')::uuid;
        IF actor IS NULL OR nonce IS NULL OR (claims->>'sid') IS NULL
          OR EXISTS(SELECT 1 FROM app.auth_session_revocations WHERE session_id=(claims->>'sid')::uuid)
          OR EXISTS(SELECT 1 FROM private.user_access_cutoffs WHERE user_id=actor AND to_timestamp((claims->>'iat')::bigint)<=invalid_before)
          THEN RAISE EXCEPTION 'Revoked administrative identity' USING ERRCODE='42501'; END IF;
        -- Serialize all account changes, including concurrent last-admin demotions.
        PERFORM pg_advisory_xact_lock(1795219200);
        IF NOT EXISTS(SELECT 1 FROM app.users WHERE id=actor AND status='active' AND role_code='administrador')
          THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501'; END IF;
        INSERT INTO audit.user_actions(id,actor_id,target_id,action,details)
          VALUES(nonce,actor,target,operation,CASE WHEN operation IN ('edit','status','create') THEN payload-'email'
            WHEN operation='provider_failure' THEN jsonb_build_object('operation',payload->>'operation') ELSE '{}'::jsonb END)
          ON CONFLICT(id) DO NOTHING;
        IF NOT FOUND THEN RAISE EXCEPTION 'Administrative request already consumed' USING ERRCODE='42501'; END IF;
        IF operation='list' THEN
          page_number := (payload->>'page')::integer; page_size := (payload->>'limit')::integer;
          IF page_number<1 OR page_size NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION 'Invalid pagination' USING ERRCODE='22023'; END IF;
          SELECT count(*) INTO total FROM app.users u LEFT JOIN app.profiles p ON p.user_id=u.id
          WHERE (coalesce(payload->>'q','')='' OR position(lower(payload->>'q') IN lower(u.username||' '||coalesce(p.public_name,'')||' '||u.id::text))>0)
            AND (coalesce(payload->>'status','')='' OR u.status=payload->>'status')
            AND (coalesce(payload->>'role','')='' OR u.role_code=payload->>'role');
          SELECT coalesce(jsonb_agg(row_data ORDER BY created_at DESC,id),'[]') INTO answer FROM (
            SELECT u.id,u.created_at,jsonb_build_object('id',u.id,'username',u.username,'publicName',p.public_name,
              'role',u.role_code,'status',u.status,'createdAt',u.created_at,'discoveredCount',NULL,'sightingCount',NULL) row_data
            FROM app.users u LEFT JOIN app.profiles p ON p.user_id=u.id
            WHERE (coalesce(payload->>'q','')='' OR position(lower(payload->>'q') IN lower(u.username||' '||coalesce(p.public_name,'')||' '||u.id::text))>0)
              AND (coalesce(payload->>'status','')='' OR u.status=payload->>'status')
              AND (coalesce(payload->>'role','')='' OR u.role_code=payload->>'role')
            ORDER BY u.created_at DESC,u.id LIMIT page_size OFFSET ((page_number-1)*page_size)
          ) AS entries;
          answer := jsonb_build_object('items',answer,'total',total,'page',page_number,'limit',page_size);
        ELSIF operation='provider_failure' THEN
          answer := jsonb_build_object('recorded',true);
        ELSIF operation='check_username' THEN
          IF EXISTS(SELECT 1 FROM app.users WHERE username_normalized=lower(payload->>'username'))
            THEN RAISE EXCEPTION 'Username unavailable' USING ERRCODE='23505'; END IF;
          answer := jsonb_build_object('available',true);
        ELSIF operation='create' THEN
          IF payload->>'role' NOT IN ('usuario','administrador') OR payload->>'status' NOT IN ('pending_legal','suspended')
            THEN RAISE EXCEPTION 'Invalid account' USING ERRCODE='22023'; END IF;
          INSERT INTO app.users(id,username,role_code,status) VALUES(target,payload->>'username',payload->>'role',payload->>'status');
          INSERT INTO app.profiles(user_id,public_name) VALUES(target,payload->>'publicName');
          INSERT INTO app.user_preferences(user_id) VALUES(target);
        ELSE
          SELECT * INTO account FROM app.users WHERE id=target FOR UPDATE;
          IF NOT FOUND THEN RAISE EXCEPTION 'Account not found' USING ERRCODE='P0002'; END IF;
          IF operation<>'get' AND account.status IN ('deleting','deleted') THEN
            IF operation<>'delete' THEN RAISE EXCEPTION 'Account awaiting deletion' USING ERRCODE='23514'; END IF;
          END IF;
          IF operation IN ('edit','status','delete') THEN
            IF target=actor AND (operation='delete' OR (operation='status' AND payload->>'status'='suspended'))
              THEN RAISE EXCEPTION 'Cannot disable own account' USING ERRCODE='23514'; END IF;
            IF account.role_code='administrador' AND account.status='active'
              AND (operation='delete' OR (operation='status' AND payload->>'status'='suspended') OR (operation='edit' AND payload->>'role'<>'administrador')) THEN
              SELECT count(*) INTO n FROM app.users WHERE role_code='administrador' AND status='active';
              IF n<=1 THEN RAISE EXCEPTION 'Last active administrator' USING ERRCODE='23514'; END IF;
            END IF;
          END IF;
          IF operation='edit' THEN
            IF payload->>'role' NOT IN ('usuario','administrador') THEN RAISE EXCEPTION 'Invalid role' USING ERRCODE='22023'; END IF;
            UPDATE app.users SET username=payload->>'username',role_code=payload->>'role' WHERE id=target;
            INSERT INTO app.profiles(user_id,public_name) VALUES(target,payload->>'publicName')
              ON CONFLICT(user_id) DO UPDATE SET public_name=EXCLUDED.public_name;
          ELSIF operation='status' THEN
            target_status := payload->>'status';
            IF target_status NOT IN ('active','suspended') THEN RAISE EXCEPTION 'Invalid status' USING ERRCODE='22023'; END IF;
            -- Invitation/legal onboarding cannot be bypassed by activation.
            IF target_status='active' THEN
              -- Serialize publication changes while evaluating exact current versions.
              LOCK TABLE app.legal_documents IN SHARE MODE;
              IF (SELECT count(DISTINCT d.kind) FROM app.legal_documents d
                WHERE d.kind IN ('terms','privacy') AND d.locale='es-CL' AND d.status='published'
                  AND d.effective_at<=now()
                  AND d.version !~* '(draft|review|candidate|borrador)'
                  AND EXISTS(SELECT 1 FROM app.user_document_events e WHERE e.user_id=target AND e.document_id=d.id
                    AND e.event_type=CASE d.kind WHEN 'terms' THEN 'terms_accepted' ELSE 'privacy_acknowledged' END))<>2
                THEN target_status:='pending_legal'; END IF;
            END IF;
            UPDATE app.users SET status=target_status WHERE id=target;
          ELSIF operation='delete' THEN
            UPDATE app.users SET status='deleting' WHERE id=target AND status<>'deleted';
          ELSIF operation<>'get' THEN RAISE EXCEPTION 'Unknown operation' USING ERRCODE='22023'; END IF;
          IF operation='delete' OR (operation='status' AND payload->>'status'='suspended') THEN
            INSERT INTO private.user_access_cutoffs(user_id) VALUES(target) ON CONFLICT(user_id) DO UPDATE SET invalid_before=clock_timestamp();
          END IF;
        END IF;
        IF operation NOT IN ('list','check_username','provider_failure') THEN
          SELECT jsonb_build_object('id',u.id,'username',u.username,'publicName',p.public_name,'role',u.role_code,
            'status',u.status,'createdAt',u.created_at,'discoveredCount',NULL,'sightingCount',NULL)
            INTO answer FROM app.users u LEFT JOIN app.profiles p ON p.user_id=u.id WHERE u.id=target;
        END IF;
        RETURN answer;
      END;
      $body$;
      REVOKE ALL ON FUNCTION app.admin_users(text,uuid,text,text,text) FROM PUBLIC,anon,authenticated;
      GRANT EXECUTE ON FUNCTION app.admin_users(text,uuid,text,text,text) TO birdex_runtime;
    `);
  }
  down(): Promise<void> {
    return Promise.reject(
      new Error(
        'Admin rollback requires a data-preserving migration; audit is retained.',
      ),
    );
  }
}
