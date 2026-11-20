import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Additive domain migration. Auth and PostGIS dependencies must already exist. */
export class CreateInitialDomain1795046400000 implements MigrationInterface {
  readonly name = 'CreateInitialDomain1795046400000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE app.roles (
        code varchar(16) PRIMARY KEY CHECK (code IN ('usuario','administrador'))
      );
      INSERT INTO app.roles(code) VALUES ('usuario'),('administrador');
      CREATE TABLE app.countries (
        code varchar(2) PRIMARY KEY CHECK (code ~ '^[A-Z]{2}$'),
        name varchar(120) NOT NULL CHECK (btrim(name) <> ''),
        status varchar(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active','hidden','archived'))
      );
      CREATE TABLE app.admin_areas (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        country_code varchar(2) NOT NULL REFERENCES app.countries(code) ON DELETE RESTRICT,
        parent_id uuid, parent_level smallint,
        level smallint NOT NULL CHECK (level BETWEEN 1 AND 32),
        code varchar(64) NOT NULL CHECK (btrim(code) <> ''),
        name varchar(160) NOT NULL CHECK (btrim(name) <> ''),
        source text, source_version varchar(100),
        UNIQUE(country_code,code), UNIQUE(id,country_code), UNIQUE(id,country_code,level),
        CHECK ((parent_id IS NULL) = (parent_level IS NULL)),
        CHECK (parent_level IS NULL OR parent_level < level),
        FOREIGN KEY(parent_id,country_code,parent_level) REFERENCES app.admin_areas(id,country_code,level) ON DELETE RESTRICT
      );
      CREATE INDEX admin_areas_parent_idx ON app.admin_areas(parent_id);
      CREATE TABLE app.places (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        name varchar(200) NOT NULL CHECK (btrim(name) <> ''),
        country_code varchar(2) NOT NULL REFERENCES app.countries(code) ON DELETE RESTRICT,
        admin_area_id uuid,
        kind varchar(64) NOT NULL CHECK (btrim(kind) <> ''),
        point extensions.geometry(Point,4326),
        status varchar(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active','hidden','archived')),
        source text NOT NULL CHECK (btrim(source) <> ''),
        UNIQUE(id,country_code),
        FOREIGN KEY(admin_area_id,country_code) REFERENCES app.admin_areas(id,country_code) ON DELETE RESTRICT,
        CHECK (point IS NULL OR (NOT extensions.ST_IsEmpty(point) AND extensions.ST_X(point) BETWEEN -180 AND 180 AND extensions.ST_Y(point) BETWEEN -90 AND 90))
      );
      CREATE INDEX places_area_idx ON app.places(admin_area_id);
      CREATE INDEX places_country_idx ON app.places(country_code);
      CREATE INDEX places_point_idx ON app.places USING gist(point);
      CREATE TABLE app.users (
        id uuid PRIMARY KEY,
        username varchar(40) NOT NULL CHECK (username ~ '^[A-Za-z0-9_]{3,40}$'),
        username_normalized varchar(40) GENERATED ALWAYS AS (lower(username)) STORED UNIQUE,
        status varchar(16) NOT NULL DEFAULT 'pending_legal' CHECK (status IN ('pending_legal','active','suspended','deleting','deleted')),
        role_code varchar(16) NOT NULL DEFAULT 'usuario' REFERENCES app.roles(code) ON DELETE RESTRICT,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX users_role_idx ON app.users(role_code);
      CREATE TABLE app.profiles (
        user_id uuid PRIMARY KEY REFERENCES app.users(id) ON DELETE RESTRICT,
        public_name varchar(100) NOT NULL CHECK (btrim(public_name) <> ''),
        bio varchar(1000), avatar_asset_id uuid,
        country_code varchar(2) REFERENCES app.countries(code) ON DELETE RESTRICT,
        admin_area_id uuid,
        visibility varchar(7) NOT NULL DEFAULT 'private' CHECK (visibility IN ('private','public')),
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
        CHECK (admin_area_id IS NULL OR country_code IS NOT NULL),
        FOREIGN KEY(admin_area_id,country_code) REFERENCES app.admin_areas(id,country_code) ON DELETE RESTRICT
      );
      CREATE INDEX profiles_area_idx ON app.profiles(admin_area_id);
      CREATE INDEX profiles_country_idx ON app.profiles(country_code);
      CREATE TABLE app.user_preferences (
        user_id uuid PRIMARY KEY REFERENCES app.users(id) ON DELETE RESTRICT,
        default_admin_area_id uuid REFERENCES app.admin_areas(id) ON DELETE RESTRICT,
        default_sighting_visibility varchar(7) NOT NULL DEFAULT 'private' CHECK (default_sighting_visibility IN ('private','public')),
        default_location_mode varchar(11) NOT NULL DEFAULT 'hidden' CHECK (default_location_mode IN ('hidden','approximate')),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX user_preferences_area_idx ON app.user_preferences(default_admin_area_id);
      CREATE TABLE app.species (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        slug varchar(100) NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
        common_name varchar(200) NOT NULL CHECK (btrim(common_name) <> ''),
        scientific_name varchar(200) NOT NULL CHECK (btrim(scientific_name) <> ''),
        family varchar(100) NOT NULL CHECK (btrim(family) <> ''),
        description text,
        status varchar(16) NOT NULL DEFAULT 'hidden' CHECK (status IN ('active','hidden','archived')),
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX species_status_name_idx ON app.species(status,common_name);
      CREATE INDEX species_scientific_name_idx ON app.species(scientific_name);
      CREATE TABLE app.species_taxon_refs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        species_id uuid NOT NULL REFERENCES app.species(id) ON DELETE RESTRICT,
        provider varchar(64) NOT NULL CHECK (btrim(provider) <> ''),
        external_id varchar(200) NOT NULL CHECK (btrim(external_id) <> ''),
        provenance text NOT NULL CHECK (btrim(provenance) <> ''),
        source_url text CHECK (source_url IS NULL OR source_url ~ '^https?://'),
        checked_at timestamptz,
        UNIQUE(provider,external_id), UNIQUE(species_id,provider,external_id)
      );
      CREATE TABLE app.habitats (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        code varchar(64) NOT NULL UNIQUE CHECK (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
        name varchar(120) NOT NULL CHECK (btrim(name) <> ''), description text
      );
      CREATE TABLE app.species_habitats (
        species_id uuid NOT NULL REFERENCES app.species(id) ON DELETE RESTRICT,
        habitat_id uuid NOT NULL REFERENCES app.habitats(id) ON DELETE RESTRICT,
        is_primary boolean NOT NULL DEFAULT false,
        PRIMARY KEY(species_id,habitat_id)
      );
      CREATE UNIQUE INDEX species_one_primary_habitat_idx ON app.species_habitats(species_id) WHERE is_primary;
      CREATE INDEX species_habitats_habitat_idx ON app.species_habitats(habitat_id);
      CREATE TABLE app.species_distribution (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        species_id uuid NOT NULL REFERENCES app.species(id) ON DELETE RESTRICT,
        country_code varchar(2) NOT NULL REFERENCES app.countries(code) ON DELETE RESTRICT,
        admin_area_id uuid, place_id uuid,
        source text NOT NULL CHECK (btrim(source) <> ''), checked_at timestamptz,
        CHECK (admin_area_id IS NULL OR place_id IS NULL),
        FOREIGN KEY(admin_area_id,country_code) REFERENCES app.admin_areas(id,country_code) ON DELETE RESTRICT,
        FOREIGN KEY(place_id,country_code) REFERENCES app.places(id,country_code) ON DELETE RESTRICT,
        UNIQUE NULLS NOT DISTINCT(species_id,country_code,admin_area_id,place_id)
      );
      CREATE INDEX species_distribution_country_idx ON app.species_distribution(country_code);
      CREATE INDEX species_distribution_area_idx ON app.species_distribution(admin_area_id);
      CREATE INDEX species_distribution_place_idx ON app.species_distribution(place_id);
      CREATE TABLE app.conservation_assessments (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        species_id uuid NOT NULL REFERENCES app.species(id) ON DELETE RESTRICT,
        label varchar(100) NOT NULL CHECK (btrim(label) <> ''),
        scope varchar(8) NOT NULL CHECK (scope IN ('global','national')),
        country_code varchar(2) REFERENCES app.countries(code) ON DELETE RESTRICT,
        source_url text NOT NULL CHECK (source_url ~ '^https?://'), checked_at timestamptz NOT NULL,
        CHECK ((scope='global' AND country_code IS NULL) OR (scope='national' AND country_code IS NOT NULL)),
        UNIQUE NULLS NOT DISTINCT(species_id,scope,country_code,source_url,checked_at)
      );
      CREATE INDEX conservation_country_idx ON app.conservation_assessments(country_code);
      CREATE TABLE app.species_privacy_policies (
        species_id uuid PRIMARY KEY REFERENCES app.species(id) ON DELETE RESTRICT,
        minimum_location_mode varchar(11) NOT NULL DEFAULT 'hidden' CHECK (minimum_location_mode IN ('hidden','approximate')),
        minimum_precision_degrees numeric(5,3) CHECK (minimum_precision_degrees BETWEEN 0.001 AND 10),
        rationale text NOT NULL CHECK (btrim(rationale) <> ''),
        policy_version integer NOT NULL DEFAULT 1 CHECK (policy_version > 0),
        reviewed_by uuid REFERENCES app.users(id) ON DELETE RESTRICT, reviewed_at timestamptz,
        CHECK ((minimum_location_mode='hidden' AND minimum_precision_degrees IS NULL) OR (minimum_location_mode='approximate' AND minimum_precision_degrees IS NOT NULL))
      );
      CREATE INDEX species_privacy_reviewer_idx ON app.species_privacy_policies(reviewed_by);
      CREATE FUNCTION app.touch_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $body$
        BEGIN NEW.updated_at=clock_timestamp(); RETURN NEW; END;
      $body$;
      REVOKE ALL ON FUNCTION app.touch_updated_at() FROM PUBLIC;
    `);
    for (const table of ['users', 'profiles', 'user_preferences', 'species']) {
      await runner.query(`CREATE TRIGGER touch_updated_at BEFORE UPDATE ON app.${table}
        FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at()`);
    }
    // The backend must set this context transaction-locally after verifying Auth.
    // No HTTP write endpoints or frontend-accessible database credentials exist.
    for (const [table, owner] of [
      ['users', 'id'],
      ['profiles', 'user_id'],
      ['user_preferences', 'user_id'],
    ]) {
      await runner.query(`
        ALTER TABLE app.${table} ENABLE ROW LEVEL SECURITY;
        ALTER TABLE app.${table} FORCE ROW LEVEL SECURITY;
        CREATE POLICY owner_select ON app.${table} FOR SELECT TO birdex_runtime
          USING (${owner}::text = nullif(current_setting('birdex.user_id',true),''));
        CREATE POLICY owner_insert ON app.${table} FOR INSERT TO birdex_runtime
          WITH CHECK (${owner}::text = nullif(current_setting('birdex.user_id',true),''));
        CREATE POLICY owner_update ON app.${table} FOR UPDATE TO birdex_runtime
          USING (${owner}::text = nullif(current_setting('birdex.user_id',true),''))
          WITH CHECK (${owner}::text = nullif(current_setting('birdex.user_id',true),''));
      `);
    }
    await runner.query(`
      GRANT USAGE ON SCHEMA app TO birdex_runtime;
      GRANT SELECT ON app.users,app.profiles,app.user_preferences TO birdex_runtime;
      GRANT INSERT(id,username) ON app.users TO birdex_runtime;
      GRANT UPDATE(username) ON app.users TO birdex_runtime;
      GRANT INSERT(user_id,public_name,bio,avatar_asset_id,country_code,admin_area_id,visibility),
        UPDATE(public_name,bio,avatar_asset_id,country_code,admin_area_id,visibility) ON app.profiles TO birdex_runtime;
      GRANT INSERT(user_id,default_admin_area_id,default_sighting_visibility,default_location_mode),
        UPDATE(default_admin_area_id,default_sighting_visibility,default_location_mode) ON app.user_preferences TO birdex_runtime;
      GRANT SELECT ON app.roles,app.countries,app.admin_areas,app.places,app.species,
        app.species_taxon_refs,app.habitats,app.species_habitats,app.species_distribution,
        app.conservation_assessments TO birdex_runtime;
    `);
    // Even accidental exposure of app through Data API provides no table access.
    for (const table of DOMAIN_TABLES) {
      await runner.query(
        `REVOKE ALL ON TABLE app.${table} FROM PUBLIC, anon, authenticated`,
      );
    }
  }

  down(): Promise<void> {
    return Promise.reject(
      new Error(
        'Domain rollback requires a separately reviewed non-destructive migration.',
      ),
    );
  }
}

export const DOMAIN_TABLES = [
  'roles',
  'countries',
  'admin_areas',
  'places',
  'users',
  'profiles',
  'user_preferences',
  'species',
  'species_taxon_refs',
  'habitats',
  'species_habitats',
  'species_distribution',
  'conservation_assessments',
  'species_privacy_policies',
] as const;
