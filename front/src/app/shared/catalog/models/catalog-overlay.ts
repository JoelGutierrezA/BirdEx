import { Bird } from './bird';
import { BIRDS } from '../data/birds.mock';
import { CHILE_REGIONS } from '../data/geography.mock';
import { HABITATS } from '../data/habitats.mock';

export interface BirdDraft {
  id: string;
  commonName: string;
  scientificName: string;
  family: string;
  description: string;
  habitatIds: readonly string[];
  regionIds: readonly string[];
  photoReferenceId: string;
  distributionSource?: string;
  distributionApproved?: boolean;
  expectedUpdatedAt?: string;
}
export interface CatalogChange {
  readonly bird: Bird;
  readonly visible: boolean;
  readonly deleted: boolean;
}
export interface CatalogEntry extends CatalogChange {
  readonly original: boolean;
}
export interface CatalogSnapshot {
  readonly version: 1;
  readonly changes: readonly CatalogChange[];
}
export const EMPTY_CATALOG_SNAPSHOT: CatalogSnapshot = { version: 1, changes: [] };
export type CatalogStorageIssue = 'corrupt' | 'unavailable' | null;

export function validateBirdDraft(draft: BirdDraft): Bird {
  const text = (value: unknown, label: string, max: number) => {
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max)
      throw new Error(`${label}: indica un valor de hasta ${max} caracteres.`);
    return value.trim();
  };
  const id = text(draft.id, 'Identificador', 100);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))
    throw new Error('El identificador admite letras minúsculas sin tildes, números y guiones.');
  const ids = (values: readonly string[], known: readonly { id: string }[], label: string) => {
    if (
      !Array.isArray(values) ||
      !values.length ||
      values.length > known.length ||
      values.some((id) => !known.some((item) => item.id === id))
    )
      throw new Error(`Selecciona ${label} válidos.`);
    return [...new Set(values)];
  };
  const habitats = ids(draft.habitatIds, HABITATS, 'hábitats');
  const regions = ids(draft.regionIds, CHILE_REGIONS, 'regiones');
  const reference = draft.photoReferenceId
    ? BIRDS.find((bird) => bird.id === draft.photoReferenceId)
    : null;
  if (draft.photoReferenceId && !reference) throw new Error('La referencia visual no es válida.');
  const original = BIRDS.find((bird) => bird.id === id);
  return {
    id,
    commonName: text(draft.commonName, 'Nombre común', 120),
    scientificName: text(draft.scientificName, 'Nombre científico', 160),
    family: text(draft.family, 'Familia', 120),
    description: text(draft.description, 'Descripción', 4000),
    habitatIds: habitats,
    locations: regions.map((regionId) => ({ countryId: 'CL', regionId })),
    photo: reference?.photo ?? null,
    ...(original?.conservation ? { conservation: original.conservation } : {}),
  };
}

export function draftFromBird(bird: Bird): BirdDraft {
  return {
    id: bird.id,
    commonName: bird.commonName,
    scientificName: bird.scientificName,
    family: bird.family,
    description: bird.description,
    habitatIds: [...bird.habitatIds],
    regionIds: [...new Set(bird.locations.map((place) => place.regionId))],
    photoReferenceId:
      bird.photoReferenceId ??
      BIRDS.find((base) => base.photo?.src === bird.photo?.src && bird.photo !== null)?.id ??
      '',
    ...(bird.updatedAt ? { expectedUpdatedAt: bird.updatedAt } : {}),
    ...(bird.distributionSource !== undefined
      ? { distributionSource: bird.distributionSource }
      : {}),
    ...(bird.distributionApproved !== undefined
      ? { distributionApproved: bird.distributionApproved }
      : {}),
  };
}

export function validateCatalogSnapshot(value: unknown): CatalogSnapshot {
  const record = (value: unknown): value is Record<string, unknown> =>
    !!value && typeof value === 'object' && !Array.isArray(value);
  if (
    !record(value) ||
    value['version'] !== 1 ||
    !Array.isArray(value['changes']) ||
    value['changes'].length > 500
  )
    throw new Error('Formato de catálogo inválido.');
  const seen = new Set<string>();
  const changes = value['changes'].map((entry: unknown): CatalogChange => {
    if (
      !record(entry) ||
      !record(entry['bird']) ||
      typeof entry['visible'] !== 'boolean' ||
      typeof entry['deleted'] !== 'boolean'
    )
      throw new Error('Cambio de catálogo inválido.');
    const source = entry['bird'];
    if (
      !Array.isArray(source['locations']) ||
      source['locations'].some((place) => !record(place) || place['countryId'] !== 'CL')
    )
      throw new Error('Regiones inválidas.');
    const photo = source['photo'];
    const reference =
      photo === null
        ? null
        : record(photo)
          ? BIRDS.find((bird) => bird.photo && bird.photo.src === photo['src'])
          : undefined;
    if (photo !== null && !reference) throw new Error('Referencia visual inválida.');
    const bird = validateBirdDraft({
      id: source['id'],
      commonName: source['commonName'],
      scientificName: source['scientificName'],
      family: source['family'],
      description: source['description'],
      habitatIds: source['habitatIds'],
      regionIds: source['locations'].map((place) => place['regionId']),
      photoReferenceId: reference?.id ?? '',
    } as BirdDraft);
    if (seen.has(bird.id) || (entry['deleted'] && BIRDS.some((base) => base.id === bird.id)))
      throw new Error('Identificador duplicado o especie original eliminada.');
    seen.add(bird.id);
    return { bird, visible: entry['visible'] && !entry['deleted'], deleted: entry['deleted'] };
  });
  return { version: 1, changes };
}
