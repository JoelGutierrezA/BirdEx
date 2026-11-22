import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DataSource, type QueryRunner } from 'typeorm';
import { IdentityService } from '../auth/identity.service.js';
import { AdminRequestSigner } from '../auth/admin-request-signer.js';
import type { AuthIdentity } from '../auth/jwt-verifier.js';
import {
  catalogDraft,
  catalogQuery,
  speciesKey,
  speciesStatus,
} from './catalog.dto.js';

interface SpeciesRow {
  id: string;
  slug: string;
  common_name: string;
  scientific_name: string;
  family: string;
  description: string | null;
  status: string;
  updated_at: Date | string;
  legacy_original: boolean;
  photo_reference_id: string | null;
  photo: unknown;
  habitat_ids: string[];
  locations: unknown[];
  distribution_source: string | null;
  distribution_approved: boolean;
  conservation: unknown;
}
const photoProjection = `CASE WHEN p.code IS NULL THEN NULL ELSE jsonb_build_object(
  'src',p.metadata->'src','title',p.metadata->'title','author',p.metadata->'author',
  'sourceUrl',p.metadata->'sourceUrl','license',p.metadata->'license','licenseUrl',p.metadata->'licenseUrl',
  'width',p.metadata->'width','height',p.metadata->'height') END`;
const editableDistribution = `FROM app.species_distribution d JOIN app.admin_areas a ON a.id=d.admin_area_id
  WHERE d.species_id=s.id AND a.level=1 AND a.country_code='CL'`;
// Explicit projection: no policies, reviewer IDs, coordinates or personal observations.
const projection = `SELECT s.id,s.slug,s.common_name,s.scientific_name,s.family,s.description,s.status,to_char(s.updated_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS updated_at,s.legacy_original,s.photo_reference_id,
 ${photoProjection} AS photo,
 ARRAY(SELECT h.code FROM app.species_habitats sh JOIN app.habitats h ON h.id=sh.habitat_id WHERE sh.species_id=s.id ORDER BY sh.is_primary DESC,h.code) AS habitat_ids,
 coalesce((SELECT jsonb_agg(jsonb_build_object('countryId',d.country_code,'regionId',a.code) ORDER BY a.code)
   FROM app.species_distribution d JOIN app.admin_areas a ON a.id=d.admin_area_id AND a.level=1 JOIN app.countries c ON c.code=d.country_code AND c.status='active'
   WHERE d.species_id=s.id AND (d.editorial_approved OR $1::boolean)), '[]') AS locations,
 (SELECT min(d.source) ${editableDistribution}) AS distribution_source,
 (EXISTS(SELECT 1 ${editableDistribution}) AND NOT EXISTS(SELECT 1 ${editableDistribution} AND NOT d.editorial_approved)) AS distribution_approved,
 (SELECT jsonb_build_object('label',c.label,'scope',c.scope,'sourceUrl',c.source_url,'checkedAt',to_char(c.checked_at AT TIME ZONE 'UTC','YYYY-MM-DD'))
   FROM app.conservation_assessments c WHERE c.species_id=s.id ORDER BY c.checked_at DESC,c.id LIMIT 1) AS conservation
 FROM app.species s LEFT JOIN app.catalog_photos p ON p.code=s.photo_reference_id`;
@Injectable()
export class CatalogService {
  constructor(
    private readonly source: DataSource,
    private readonly identities: IdentityService,
    private readonly signer: AdminRequestSigner,
  ) {}
  private async read<T>(operation: () => Promise<T>): Promise<T> {
    if (!this.source.isInitialized)
      throw new ServiceUnavailableException(
        'El catálogo real no está disponible.',
      );
    try {
      return await operation();
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException(
        'No se pudo consultar el catálogo real. Comprueba la migración editorial y la conexión.',
      );
    }
  }
  private bird(row: SpeciesRow, admin: boolean) {
    const historical = !admin && row.status !== 'active';
    return {
      id: row.slug,
      databaseId: row.id,
      commonName: historical
        ? 'Especie fuera del catálogo visible'
        : row.common_name,
      scientificName: historical ? '' : row.scientific_name,
      family: historical ? '' : row.family,
      description: historical ? '' : (row.description ?? ''),
      habitatIds: historical ? [] : row.habitat_ids,
      locations: historical ? [] : row.locations,
      photo: historical ? null : row.photo,
      status: row.status,
      ...(historical
        ? { historical: true }
        : row.conservation
          ? { conservation: row.conservation }
          : {}),
      ...(admin
        ? {
            updatedAt:
              typeof row.updated_at === 'string'
                ? row.updated_at
                : row.updated_at.toISOString(),
            photoReferenceId: row.photo_reference_id ?? '',
            distributionSource: row.distribution_source ?? '',
            distributionApproved: row.distribution_approved,
          }
        : {}),
    };
  }
  async list(query: unknown, admin = false) {
    const f = catalogQuery(query, admin);
    return this.read(async () => {
      const args = [
        admin,
        f.q,
        f.family,
        f.habitat,
        f.region,
        f.country,
        f.status,
      ];
      const where = `WHERE ($1::boolean OR s.status='active') AND ($7='' OR s.status=$7)
        AND ($2='' OR position($2 IN lower(translate(s.common_name||' '||s.scientific_name,'ÁÉÍÓÚÜÑáéíóúüñ','AEIOUUNaeiouun')))>0)
        AND ($3='' OR s.family=$3)
        AND ($4='' OR EXISTS(SELECT 1 FROM app.species_habitats sh JOIN app.habitats h ON h.id=sh.habitat_id WHERE sh.species_id=s.id AND h.code=$4))
        AND (($5='' AND $6='') OR EXISTS(SELECT 1 FROM app.species_distribution d LEFT JOIN app.admin_areas a ON a.id=d.admin_area_id
          WHERE d.species_id=s.id AND (d.editorial_approved OR $1::boolean) AND ($5='' OR (a.level=1 AND a.code=$5)) AND ($6='' OR d.country_code=$6)))`;
      const [count]: { total: number }[] = await this.source.query(
        `SELECT count(*)::integer AS total FROM app.species s ${where}`,
        args,
      );
      const rows: SpeciesRow[] = await this.source.query(
        `${projection} ${where} ORDER BY s.common_name,s.slug LIMIT $8 OFFSET $9`,
        [...args, f.limit, (f.page - 1) * f.limit],
      );
      return {
        items: rows.map((row) =>
          admin
            ? {
                bird: this.bird(row, true),
                visible: row.status === 'active',
                deleted: row.status === 'archived',
                original: row.legacy_original,
              }
            : this.bird(row, false),
        ),
        total: count.total,
        page: f.page,
        limit: f.limit,
      };
    });
  }
  detail(
    key: string,
    admin: true,
  ): Promise<{
    bird: ReturnType<CatalogService['bird']>;
    visible: boolean;
    deleted: boolean;
    original: boolean;
  }>;
  detail(
    key: string,
    admin?: false,
  ): Promise<ReturnType<CatalogService['bird']>>;
  async detail(key: string, admin = false) {
    const slug = speciesKey(key);
    return this.read(async () => {
      const [row]: SpeciesRow[] = await this.source.query(
        `${projection} WHERE s.slug=$2`,
        [admin, slug],
      );
      if (!row) throw new NotFoundException('Especie no encontrada.');
      const bird = this.bird(row, admin);
      return admin
        ? {
            bird,
            visible: row.status === 'active',
            deleted: row.status === 'archived',
            original: row.legacy_original,
          }
        : bird;
    });
  }
  async options() {
    return this.read(async () => {
      const countries = await this.source.query(
        "SELECT code AS id,name FROM app.countries WHERE status='active' ORDER BY name",
      );
      const regions = await this.source.query(
        'SELECT a.code AS id,a.country_code AS "countryId",a.name,a.name AS "shortName" FROM app.admin_areas a JOIN app.countries c ON c.code=a.country_code WHERE a.level=1 AND c.status=\'active\' ORDER BY a.code',
      );
      const habitats = await this.source.query(
        'SELECT code AS id,name FROM app.habitats ORDER BY name',
      );
      const families: { family: string }[] = await this.source.query(
        "SELECT DISTINCT family FROM app.species WHERE status='active' ORDER BY family",
      );
      const photos = await this.source.query(
        `SELECT p.code AS id,p.common_name AS "commonName",${photoProjection} AS photo FROM app.catalog_photos p ORDER BY p.code`,
      );
      return {
        countries,
        regions,
        habitats,
        families: families.map((row) => row.family),
        photos,
      };
    });
  }
  private async write(
    identity: AuthIdentity,
    operation: string,
    slug: string,
    payload: unknown,
  ) {
    await this.identities.transaction(identity, async (runner: QueryRunner) => {
      try {
        const [row]: { id: string }[] = await runner.query(
          'SELECT id FROM app.species WHERE slug=$1',
          [slug],
        );
        if (operation !== 'catalog:create' && !row)
          throw new NotFoundException('Especie no encontrada.');
        const [{ id: tx }]: { id: string }[] = await runner.query(
          'SELECT pg_current_xact_id()::text AS id',
        );
        const body = JSON.stringify(payload),
          target = row?.id ?? null;
        const signed = this.signer.sign(identity, tx, operation, target, body);
        await runner.query('SELECT app.write_catalog($1,$2,$3,$4,$5)', [
          operation,
          target,
          body,
          signed.assertion,
          signed.signature,
        ]);
      } catch (error) {
        const code = (error as { code?: string }).code;
        if (code === '23505')
          throw new ConflictException(
            'El identificador ya existe y no se puede reutilizar.',
          );
        if (code === '40001')
          throw new ConflictException(
            'La especie cambió. Recarga su ficha antes de guardar.',
          );
        if (code === '23503' || code === '22023')
          throw new ConflictException(
            'Referencias o datos editoriales inválidos.',
          );
        if (code === '42501')
          throw new ForbiddenException(
            'Se requiere autorización editorial real y vigente.',
          );
        throw error;
      }
    });
    return this.detail(slug, true);
  }
  create(identity: AuthIdentity, input: unknown) {
    const draft = catalogDraft(input);
    return this.write(identity, 'catalog:create', draft.id, draft);
  }
  edit(identity: AuthIdentity, key: string, input: unknown) {
    const slug = speciesKey(key),
      draft = catalogDraft(input);
    if (draft.id !== slug)
      throw new ConflictException(
        'El identificador estable no se puede cambiar.',
      );
    if (!draft.expectedUpdatedAt)
      throw new ConflictException('Recarga la ficha antes de editar.');
    return this.write(identity, 'catalog:edit', slug, draft);
  }
  status(identity: AuthIdentity, key: string, input: unknown) {
    const body = input as { status?: unknown };
    if (
      !body ||
      typeof body !== 'object' ||
      Object.keys(body).some((key) => key !== 'status')
    )
      throw new ConflictException('Campos de estado inválidos.');
    return this.write(identity, 'catalog:status', speciesKey(key), {
      status: speciesStatus(body.status),
    });
  }
}
