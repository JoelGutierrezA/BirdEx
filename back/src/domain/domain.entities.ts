import { EntitySchema } from 'typeorm';
export interface Point {
  type: 'Point';
  coordinates: [number, number];
}

// Migration SQL owns constraints and lifecycle; these mappings never synchronize.
export interface Role {
  code: string;
}
export const RoleEntity = new EntitySchema<Role>({
  name: 'Role',
  tableName: 'roles',
  schema: 'app',
  synchronize: false,
  columns: {
    code: {
      type: 'varchar',
      length: 16,
      primary: true,
    },
  },
});

export interface Country {
  code: string;
  name: string;
  status: string;
}
export const CountryEntity = new EntitySchema<Country>({
  name: 'Country',
  tableName: 'countries',
  schema: 'app',
  synchronize: false,
  columns: {
    code: {
      type: 'varchar',
      length: 2,
      primary: true,
    },
    name: {
      type: 'varchar',
      length: 120,
    },
    status: {
      type: 'varchar',
      length: 16,
    },
  },
});

export interface AdminArea {
  id: string;
  country_code: string;
  parent_id: string | null;
  parent_level: number | null;
  level: number;
  code: string;
  name: string;
  source: string | null;
  source_version: string | null;
}
export const AdminAreaEntity = new EntitySchema<AdminArea>({
  name: 'AdminArea',
  tableName: 'admin_areas',
  schema: 'app',
  synchronize: false,
  columns: {
    id: {
      generated: 'uuid',
      default: () => 'gen_random_uuid()',
      type: 'uuid',
      primary: true,
    },
    country_code: {
      type: 'varchar',
      length: 2,
    },
    parent_id: {
      type: 'uuid',
      nullable: true,
    },
    parent_level: {
      type: 'smallint',
      nullable: true,
    },
    level: {
      type: 'smallint',
    },
    code: {
      type: 'varchar',
      length: 64,
    },
    name: {
      type: 'varchar',
      length: 160,
    },
    source: {
      type: 'text',
      nullable: true,
    },
    source_version: {
      type: 'varchar',
      length: 100,
      nullable: true,
    },
  },
  foreignKeys: [
    {
      target: 'Country',
      columnNames: ['country_code'],
      referencedColumnNames: ['code'],
      onDelete: 'RESTRICT',
    },
    {
      target: 'AdminArea',
      columnNames: ['parent_id', 'country_code', 'parent_level'],
      referencedColumnNames: ['id', 'country_code', 'level'],
      onDelete: 'RESTRICT',
    },
  ],
});

export interface Place {
  id: string;
  name: string;
  country_code: string;
  admin_area_id: string | null;
  kind: string;
  point: Point | null;
  status: string;
  source: string;
}
export const PlaceEntity = new EntitySchema<Place>({
  name: 'Place',
  tableName: 'places',
  schema: 'app',
  synchronize: false,
  columns: {
    id: {
      generated: 'uuid',
      default: () => 'gen_random_uuid()',
      type: 'uuid',
      primary: true,
    },
    name: {
      type: 'varchar',
      length: 200,
    },
    country_code: {
      type: 'varchar',
      length: 2,
    },
    admin_area_id: {
      type: 'uuid',
      nullable: true,
    },
    kind: {
      type: 'varchar',
      length: 64,
    },
    point: {
      type: 'geometry',
      nullable: true,
      spatialFeatureType: 'Point',
      srid: 4326,
    },
    status: {
      type: 'varchar',
      length: 16,
    },
    source: {
      type: 'text',
    },
  },
  foreignKeys: [
    {
      target: 'Country',
      columnNames: ['country_code'],
      referencedColumnNames: ['code'],
      onDelete: 'RESTRICT',
    },
    {
      target: 'AdminArea',
      columnNames: ['admin_area_id', 'country_code'],
      referencedColumnNames: ['id', 'country_code'],
      onDelete: 'RESTRICT',
    },
  ],
});

export interface User {
  id: string;
  username: string;
  username_normalized: string;
  status: string;
  role_code: string;
  created_at: Date;
  updated_at: Date;
}
export const UserEntity = new EntitySchema<User>({
  name: 'User',
  tableName: 'users',
  schema: 'app',
  synchronize: false,
  columns: {
    id: {
      type: 'uuid',
      primary: true,
    },
    username: {
      type: 'varchar',
      length: 40,
    },
    username_normalized: {
      type: 'varchar',
      length: 40,
      asExpression: 'lower(username)',
      generatedType: 'STORED',
      insert: false,
      update: false,
    },
    status: {
      type: 'varchar',
      length: 16,
    },
    role_code: {
      type: 'varchar',
      length: 16,
    },
    created_at: {
      type: 'timestamptz',
      createDate: true,
    },
    updated_at: {
      type: 'timestamptz',
      updateDate: true,
    },
  },
  foreignKeys: [
    {
      target: 'Role',
      columnNames: ['role_code'],
      referencedColumnNames: ['code'],
      onDelete: 'RESTRICT',
    },
  ],
});

export interface Profile {
  user_id: string;
  public_name: string;
  bio: string | null;
  avatar_asset_id: string | null;
  country_code: string | null;
  admin_area_id: string | null;
  visibility: string;
  created_at: Date;
  updated_at: Date;
}
export const ProfileEntity = new EntitySchema<Profile>({
  name: 'Profile',
  tableName: 'profiles',
  schema: 'app',
  synchronize: false,
  columns: {
    user_id: {
      type: 'uuid',
      primary: true,
    },
    public_name: {
      type: 'varchar',
      length: 100,
    },
    bio: {
      type: 'varchar',
      length: 1000,
      nullable: true,
    },
    avatar_asset_id: {
      type: 'uuid',
      nullable: true,
    },
    country_code: {
      type: 'varchar',
      length: 2,
      nullable: true,
    },
    admin_area_id: {
      type: 'uuid',
      nullable: true,
    },
    visibility: {
      type: 'varchar',
      length: 7,
    },
    created_at: {
      type: 'timestamptz',
      createDate: true,
    },
    updated_at: {
      type: 'timestamptz',
      updateDate: true,
    },
  },
  foreignKeys: [
    {
      target: 'User',
      columnNames: ['user_id'],
      referencedColumnNames: ['id'],
      onDelete: 'RESTRICT',
    },
    {
      target: 'Country',
      columnNames: ['country_code'],
      referencedColumnNames: ['code'],
      onDelete: 'RESTRICT',
    },
    {
      target: 'AdminArea',
      columnNames: ['admin_area_id', 'country_code'],
      referencedColumnNames: ['id', 'country_code'],
      onDelete: 'RESTRICT',
    },
  ],
});

export interface UserPreference {
  user_id: string;
  default_admin_area_id: string | null;
  default_sighting_visibility: string;
  default_location_mode: string;
  updated_at: Date;
}
export const UserPreferenceEntity = new EntitySchema<UserPreference>({
  name: 'UserPreference',
  tableName: 'user_preferences',
  schema: 'app',
  synchronize: false,
  columns: {
    user_id: {
      type: 'uuid',
      primary: true,
    },
    default_admin_area_id: {
      type: 'uuid',
      nullable: true,
    },
    default_sighting_visibility: {
      type: 'varchar',
      length: 7,
    },
    default_location_mode: {
      type: 'varchar',
      length: 11,
    },
    updated_at: {
      type: 'timestamptz',
      updateDate: true,
    },
  },
  foreignKeys: [
    {
      target: 'User',
      columnNames: ['user_id'],
      referencedColumnNames: ['id'],
      onDelete: 'RESTRICT',
    },
    {
      target: 'AdminArea',
      columnNames: ['default_admin_area_id'],
      referencedColumnNames: ['id'],
      onDelete: 'RESTRICT',
    },
  ],
});

export interface Species {
  id: string;
  slug: string;
  common_name: string;
  scientific_name: string;
  family: string;
  description: string | null;
  status: string;
  created_at: Date;
  updated_at: Date;
}
export const SpeciesEntity = new EntitySchema<Species>({
  name: 'Species',
  tableName: 'species',
  schema: 'app',
  synchronize: false,
  columns: {
    id: {
      generated: 'uuid',
      default: () => 'gen_random_uuid()',
      type: 'uuid',
      primary: true,
    },
    slug: {
      type: 'varchar',
      length: 100,
    },
    common_name: {
      type: 'varchar',
      length: 200,
    },
    scientific_name: {
      type: 'varchar',
      length: 200,
    },
    family: {
      type: 'varchar',
      length: 100,
    },
    description: {
      type: 'text',
      nullable: true,
    },
    status: {
      type: 'varchar',
      length: 16,
    },
    created_at: {
      type: 'timestamptz',
      createDate: true,
    },
    updated_at: {
      type: 'timestamptz',
      updateDate: true,
    },
  },
});

export interface SpeciesTaxonRef {
  id: string;
  species_id: string;
  provider: string;
  external_id: string;
  provenance: string;
  source_url: string | null;
  checked_at: Date | null;
}
export const SpeciesTaxonRefEntity = new EntitySchema<SpeciesTaxonRef>({
  name: 'SpeciesTaxonRef',
  tableName: 'species_taxon_refs',
  schema: 'app',
  synchronize: false,
  columns: {
    id: {
      generated: 'uuid',
      default: () => 'gen_random_uuid()',
      type: 'uuid',
      primary: true,
    },
    species_id: {
      type: 'uuid',
    },
    provider: {
      type: 'varchar',
      length: 64,
    },
    external_id: {
      type: 'varchar',
      length: 200,
    },
    provenance: {
      type: 'text',
    },
    source_url: {
      type: 'text',
      nullable: true,
    },
    checked_at: {
      type: 'timestamptz',
      nullable: true,
    },
  },
  foreignKeys: [
    {
      target: 'Species',
      columnNames: ['species_id'],
      referencedColumnNames: ['id'],
      onDelete: 'RESTRICT',
    },
  ],
});

export interface Habitat {
  id: string;
  code: string;
  name: string;
  description: string | null;
}
export const HabitatEntity = new EntitySchema<Habitat>({
  name: 'Habitat',
  tableName: 'habitats',
  schema: 'app',
  synchronize: false,
  columns: {
    id: {
      generated: 'uuid',
      default: () => 'gen_random_uuid()',
      type: 'uuid',
      primary: true,
    },
    code: {
      type: 'varchar',
      length: 64,
    },
    name: {
      type: 'varchar',
      length: 120,
    },
    description: {
      type: 'text',
      nullable: true,
    },
  },
});

export interface SpeciesHabitat {
  species_id: string;
  habitat_id: string;
  is_primary: boolean;
}
export const SpeciesHabitatEntity = new EntitySchema<SpeciesHabitat>({
  name: 'SpeciesHabitat',
  tableName: 'species_habitats',
  schema: 'app',
  synchronize: false,
  columns: {
    species_id: {
      type: 'uuid',
      primary: true,
    },
    habitat_id: {
      type: 'uuid',
      primary: true,
    },
    is_primary: {
      type: 'boolean',
    },
  },
  foreignKeys: [
    {
      target: 'Species',
      columnNames: ['species_id'],
      referencedColumnNames: ['id'],
      onDelete: 'RESTRICT',
    },
    {
      target: 'Habitat',
      columnNames: ['habitat_id'],
      referencedColumnNames: ['id'],
      onDelete: 'RESTRICT',
    },
  ],
});

export interface SpeciesDistribution {
  id: string;
  species_id: string;
  country_code: string;
  admin_area_id: string | null;
  place_id: string | null;
  source: string;
  checked_at: Date | null;
}
export const SpeciesDistributionEntity = new EntitySchema<SpeciesDistribution>({
  name: 'SpeciesDistribution',
  tableName: 'species_distribution',
  schema: 'app',
  synchronize: false,
  columns: {
    id: {
      generated: 'uuid',
      default: () => 'gen_random_uuid()',
      type: 'uuid',
      primary: true,
    },
    species_id: {
      type: 'uuid',
    },
    country_code: {
      type: 'varchar',
      length: 2,
    },
    admin_area_id: {
      type: 'uuid',
      nullable: true,
    },
    place_id: {
      type: 'uuid',
      nullable: true,
    },
    source: {
      type: 'text',
    },
    checked_at: {
      type: 'timestamptz',
      nullable: true,
    },
  },
  foreignKeys: [
    {
      target: 'Species',
      columnNames: ['species_id'],
      referencedColumnNames: ['id'],
      onDelete: 'RESTRICT',
    },
    {
      target: 'Country',
      columnNames: ['country_code'],
      referencedColumnNames: ['code'],
      onDelete: 'RESTRICT',
    },
    {
      target: 'AdminArea',
      columnNames: ['admin_area_id', 'country_code'],
      referencedColumnNames: ['id', 'country_code'],
      onDelete: 'RESTRICT',
    },
    {
      target: 'Place',
      columnNames: ['place_id', 'country_code'],
      referencedColumnNames: ['id', 'country_code'],
      onDelete: 'RESTRICT',
    },
  ],
});

export interface ConservationAssessment {
  id: string;
  species_id: string;
  label: string;
  scope: string;
  country_code: string | null;
  source_url: string;
  checked_at: Date;
}
export const ConservationAssessmentEntity =
  new EntitySchema<ConservationAssessment>({
    name: 'ConservationAssessment',
    tableName: 'conservation_assessments',
    schema: 'app',
    synchronize: false,
    columns: {
      id: {
        generated: 'uuid',
        default: () => 'gen_random_uuid()',
        type: 'uuid',
        primary: true,
      },
      species_id: {
        type: 'uuid',
      },
      label: {
        type: 'varchar',
        length: 100,
      },
      scope: {
        type: 'varchar',
        length: 8,
      },
      country_code: {
        type: 'varchar',
        length: 2,
        nullable: true,
      },
      source_url: {
        type: 'text',
      },
      checked_at: {
        type: 'timestamptz',
      },
    },
    foreignKeys: [
      {
        target: 'Species',
        columnNames: ['species_id'],
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
      },
      {
        target: 'Country',
        columnNames: ['country_code'],
        referencedColumnNames: ['code'],
        onDelete: 'RESTRICT',
      },
    ],
  });

export interface SpeciesPrivacyPolicy {
  species_id: string;
  minimum_location_mode: string;
  minimum_precision_degrees: string | null;
  rationale: string;
  policy_version: number;
  reviewed_by: string | null;
  reviewed_at: Date | null;
}
export const SpeciesPrivacyPolicyEntity =
  new EntitySchema<SpeciesPrivacyPolicy>({
    name: 'SpeciesPrivacyPolicy',
    tableName: 'species_privacy_policies',
    schema: 'app',
    synchronize: false,
    columns: {
      species_id: {
        type: 'uuid',
        primary: true,
      },
      minimum_location_mode: {
        type: 'varchar',
        length: 11,
      },
      minimum_precision_degrees: {
        type: 'numeric',
        nullable: true,
        precision: 5,
        scale: 3,
      },
      rationale: {
        type: 'text',
      },
      policy_version: {
        type: 'integer',
      },
      reviewed_by: {
        type: 'uuid',
        nullable: true,
      },
      reviewed_at: {
        type: 'timestamptz',
        nullable: true,
      },
    },
    foreignKeys: [
      {
        target: 'Species',
        columnNames: ['species_id'],
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
      },
      {
        target: 'User',
        columnNames: ['reviewed_by'],
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
      },
    ],
  });

export const DOMAIN_ENTITIES = [
  RoleEntity,
  CountryEntity,
  AdminAreaEntity,
  PlaceEntity,
  UserEntity,
  ProfileEntity,
  UserPreferenceEntity,
  SpeciesEntity,
  SpeciesTaxonRefEntity,
  HabitatEntity,
  SpeciesHabitatEntity,
  SpeciesDistributionEntity,
  ConservationAssessmentEntity,
  SpeciesPrivacyPolicyEntity,
];
