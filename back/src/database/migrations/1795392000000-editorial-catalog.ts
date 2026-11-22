import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Prepared only: additive editorial metadata and signed backend writes. */
export class EditorialCatalog1795392000000 implements MigrationInterface {
  readonly name = 'EditorialCatalog1795392000000';
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE app.catalog_photos (
        code varchar(100) PRIMARY KEY CHECK(code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
        common_name varchar(120) NOT NULL, metadata jsonb NOT NULL,
        CHECK(jsonb_typeof(metadata)='object' AND metadata ?& ARRAY['src','sourceUrl','licenseUrl','author','license','title','width','height'] AND metadata->>'src' ~ '^/images/birds/[a-z0-9-]+[.]jpg$'
          AND metadata->>'sourceUrl' ~ '^https://' AND metadata->>'licenseUrl' ~ '^https://'
          AND length(metadata->>'author')>0 AND length(metadata->>'license')>0)
      );
      ALTER TABLE app.species ADD COLUMN photo_reference_id varchar(100) REFERENCES app.catalog_photos(code) ON DELETE RESTRICT;
      ALTER TABLE app.species ADD COLUMN legacy_original boolean NOT NULL DEFAULT false;
      ALTER TABLE app.species_distribution ADD COLUMN editorial_approved boolean NOT NULL DEFAULT false;
      CREATE INDEX species_public_status_idx ON app.species(status,common_name,slug);
      CREATE TABLE audit.catalog_actions (
        id uuid PRIMARY KEY, actor_id uuid NOT NULL, species_id uuid REFERENCES app.species(id) ON DELETE RESTRICT,
        action text NOT NULL, occurred_at timestamptz NOT NULL DEFAULT now()
      );
      REVOKE ALL ON app.catalog_photos FROM PUBLIC,anon,authenticated;
      GRANT SELECT ON app.catalog_photos TO birdex_runtime;
      REVOKE ALL ON audit.catalog_actions FROM PUBLIC,anon,authenticated,birdex_runtime;
      CREATE FUNCTION app.write_catalog(operation text,target uuid,payload_text text,assertion_text text,signature text)
      RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $body$
      DECLARE claims jsonb; payload jsonb; expected bytea; provided bytea; difference integer:=0;
        n integer; seconds_now bigint; actor uuid; nonce uuid; item app.species%ROWTYPE; result_id uuid; habitat_code text; ordinal integer;
      BEGIN
        IF operation NOT IN ('catalog:create','catalog:edit','catalog:status') OR assertion_text IS NULL OR length(assertion_text)>4096
          OR signature IS NULL OR signature !~ '^[a-f0-9]{64}$' OR payload_text IS NULL OR length(payload_text)>32768
          THEN RAISE EXCEPTION 'Verified editorial request required' USING ERRCODE='42501'; END IF;
        expected:=private.admin_request_mac(assertion_text);
        IF expected IS NULL THEN RAISE EXCEPTION 'Signing key unavailable' USING ERRCODE='42501'; END IF;
        provided:=decode(signature,'hex');
        FOR n IN 0..31 LOOP difference:=difference | (get_byte(expected,n) # get_byte(provided,n)); END LOOP;
        IF difference<>0 THEN RAISE EXCEPTION 'Invalid signature' USING ERRCODE='42501'; END IF;
        claims:=assertion_text::jsonb; payload:=payload_text::jsonb; seconds_now:=floor(extract(epoch FROM clock_timestamp()));
        IF (claims->>'v') IS DISTINCT FROM '1' OR (claims->>'tx') IS DISTINCT FROM pg_current_xact_id()::text
          OR (claims->>'operation') IS DISTINCT FROM operation OR (claims->>'target') IS DISTINCT FROM target::text
          OR (claims->>'payloadHash') IS DISTINCT FROM encode(sha256(convert_to(payload_text,'UTF8')),'hex')
          OR (coalesce((claims->>'exp')::bigint,0)>seconds_now AND (claims->>'exp')::bigint<=seconds_now+30
            AND (claims->>'exp')::bigint<=coalesce((claims->>'jwtExp')::bigint,0)
            AND coalesce((claims->>'iat')::bigint,0)>0 AND (claims->>'iat')::bigint<=seconds_now+5) IS NOT TRUE
          THEN RAISE EXCEPTION 'Expired or mismatched authorization' USING ERRCODE='42501'; END IF;
        actor:=(claims->>'sub')::uuid; nonce:=(claims->>'nonce')::uuid;
        IF actor IS NULL OR nonce IS NULL OR claims->>'sid' IS NULL
          OR EXISTS(SELECT 1 FROM app.auth_session_revocations WHERE session_id=(claims->>'sid')::uuid)
          OR EXISTS(SELECT 1 FROM private.user_access_cutoffs WHERE user_id=actor AND to_timestamp((claims->>'iat')::bigint)<=invalid_before)
          THEN RAISE EXCEPTION 'Revoked identity' USING ERRCODE='42501'; END IF;
        PERFORM pg_advisory_xact_lock(1795219200);
        IF NOT EXISTS(SELECT 1 FROM app.users WHERE id=actor AND role_code='administrador' AND status='active')
          THEN RAISE EXCEPTION 'Active administrator required' USING ERRCODE='42501'; END IF;
        IF jsonb_typeof(payload)<>'object' THEN RAISE EXCEPTION 'Invalid payload' USING ERRCODE='22023'; END IF;
        IF operation='catalog:create' THEN
          IF target IS NOT NULL THEN RAISE EXCEPTION 'Slug already reserved' USING ERRCODE='23505'; END IF;
        ELSE
          SELECT * INTO item FROM app.species WHERE id=target FOR UPDATE;
          IF NOT FOUND THEN RAISE EXCEPTION 'Unknown species' USING ERRCODE='23503'; END IF;
        END IF;
        IF operation='catalog:status' THEN
          IF (payload->>'status' IN ('active','hidden','archived')) IS NOT TRUE
            OR EXISTS(SELECT 1 FROM jsonb_object_keys(payload) k WHERE k<>'status')
            THEN RAISE EXCEPTION 'Invalid status' USING ERRCODE='22023'; END IF;
          UPDATE app.species SET status=payload->>'status' WHERE id=target;
          result_id:=target;
        ELSE
          IF EXISTS(SELECT 1 FROM jsonb_object_keys(payload) k WHERE k NOT IN
              ('id','commonName','scientificName','family','description','habitatIds','regionIds','photoReferenceId','distributionSource','distributionApproved','expectedUpdatedAt'))
            OR (payload->>'id' ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(payload->>'id')<=100
              AND length(btrim(payload->>'commonName')) BETWEEN 1 AND 120 AND length(btrim(payload->>'scientificName')) BETWEEN 1 AND 160
              AND length(btrim(payload->>'family')) BETWEEN 1 AND 100 AND length(btrim(payload->>'description')) BETWEEN 1 AND 4000
              AND jsonb_typeof(payload->'habitatIds')='array' AND jsonb_typeof(payload->'regionIds')='array'
              AND jsonb_typeof(payload->'distributionApproved')='boolean' AND length(payload->>'distributionSource') BETWEEN 1 AND 1000) IS NOT TRUE
            THEN RAISE EXCEPTION 'Invalid editorial fields' USING ERRCODE='22023'; END IF;
          IF jsonb_array_length(payload->'habitatIds') NOT BETWEEN 1 AND 32 OR jsonb_array_length(payload->'regionIds')>64
            OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(payload->'habitatIds') h WHERE NOT EXISTS(SELECT 1 FROM app.habitats WHERE code=h))
            OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(payload->'regionIds') r WHERE NOT EXISTS(SELECT 1 FROM app.admin_areas a JOIN app.countries c ON c.code=a.country_code WHERE a.code=r AND a.country_code='CL' AND a.level=1 AND c.status='active'))
            OR (coalesce(payload->>'photoReferenceId','')<>'' AND NOT EXISTS(SELECT 1 FROM app.catalog_photos WHERE code=payload->>'photoReferenceId'))
            THEN RAISE EXCEPTION 'Invalid editorial references' USING ERRCODE='23503'; END IF;
          IF operation='catalog:edit' THEN
            IF item.slug IS DISTINCT FROM payload->>'id' THEN RAISE EXCEPTION 'Immutable slug' USING ERRCODE='22023'; END IF;
            IF (payload->>'expectedUpdatedAt') IS NULL OR item.updated_at IS DISTINCT FROM (payload->>'expectedUpdatedAt')::timestamptz
              THEN RAISE EXCEPTION 'Concurrent edit' USING ERRCODE='40001'; END IF;
            UPDATE app.species SET common_name=payload->>'commonName',scientific_name=payload->>'scientificName',family=payload->>'family',
              description=payload->>'description',photo_reference_id=nullif(payload->>'photoReferenceId','') WHERE id=target;
            result_id:=target;
          ELSE
            INSERT INTO app.species(slug,common_name,scientific_name,family,description,status,photo_reference_id)
              VALUES(payload->>'id',payload->>'commonName',payload->>'scientificName',payload->>'family',payload->>'description','active',nullif(payload->>'photoReferenceId','')) RETURNING id INTO result_id;
          END IF;
          -- This endpoint owns only habitat and region associations; place/national provenance is retained.
          DELETE FROM app.species_habitats WHERE species_id=result_id;
          FOR habitat_code,ordinal IN SELECT value,ordinality::integer FROM jsonb_array_elements_text(payload->'habitatIds') WITH ORDINALITY LOOP
            INSERT INTO app.species_habitats(species_id,habitat_id,is_primary) SELECT result_id,id,ordinal=1 FROM app.habitats WHERE code=habitat_code;
          END LOOP;
          DELETE FROM app.species_distribution d USING app.admin_areas a WHERE d.species_id=result_id AND d.admin_area_id=a.id AND a.level=1 AND a.country_code='CL';
          INSERT INTO app.species_distribution(species_id,country_code,admin_area_id,source,editorial_approved)
            SELECT result_id,a.country_code,a.id,payload->>'distributionSource',(payload->>'distributionApproved')::boolean
            FROM jsonb_array_elements_text(payload->'regionIds') r JOIN app.admin_areas a ON a.code=r AND a.country_code='CL' AND a.level=1;
        END IF;
        INSERT INTO audit.catalog_actions(id,actor_id,species_id,action) VALUES(nonce,actor,result_id,operation);
        RETURN result_id;
      END;
      $body$;
      REVOKE ALL ON FUNCTION app.write_catalog(text,uuid,text,text,text) FROM PUBLIC,anon,authenticated;
      GRANT EXECUTE ON FUNCTION app.write_catalog(text,uuid,text,text,text) TO birdex_runtime;
    `);
  }
  down(): Promise<void> {
    return Promise.reject(
      new Error(
        'El catálogo requiere una reversión no destructiva revisada por separado.',
      ),
    );
  }
}
