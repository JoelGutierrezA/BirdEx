import {
  COLLECTION_DESCRIPTION_MAX,
  COLLECTION_NAME_MAX,
  CollectionSnapshot,
  EMPTY_COLLECTION_SNAPSHOT,
  PersonalCollection,
} from '../models/collection';

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function identifiers(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value.filter(
        (id): id is string =>
          typeof id === 'string' && id.length > 0 && id.length <= 100 && id.trim() === id,
      ),
    ),
  ];
}

/** Conserva datos recuperables y descarta campos ajenos, duplicados y entradas inválidas. */
export function validateCollectionSnapshot(value: unknown): {
  state: CollectionSnapshot;
  repaired: boolean;
} {
  if (
    !record(value) ||
    value['version'] !== 1 ||
    !Array.isArray(value['discoveredBirdIds']) ||
    !Array.isArray(value['collections'])
  ) {
    return { state: EMPTY_COLLECTION_SNAPSHOT, repaired: true };
  }
  const discoveredBirdIds = identifiers(value['discoveredBirdIds']);
  let repaired =
    discoveredBirdIds.length !== value['discoveredBirdIds'].length ||
    Object.keys(value).some(
      (key) => !['version', 'discoveredBirdIds', 'collections'].includes(key),
    );
  const collections: PersonalCollection[] = [];
  const seen = new Set<string>();
  for (const item of value['collections']) {
    if (
      !record(item) ||
      typeof item['id'] !== 'string' ||
      identifiers([item['id']]).length !== 1 ||
      seen.has(item['id']) ||
      typeof item['name'] !== 'string' ||
      !item['name'].trim() ||
      item['name'].trim().length > COLLECTION_NAME_MAX ||
      (item['description'] !== undefined && typeof item['description'] !== 'string') ||
      !Array.isArray(item['birdIds'])
    ) {
      repaired = true;
      continue;
    }
    const description = typeof item['description'] === 'string' ? item['description'].trim() : '';
    if (description.length > COLLECTION_DESCRIPTION_MAX) {
      repaired = true;
      continue;
    }
    const birdIds = identifiers(item['birdIds']);
    const name = item['name'].trim();
    repaired ||=
      birdIds.length !== item['birdIds'].length ||
      name !== item['name'] ||
      (typeof item['description'] === 'string' && description !== item['description']) ||
      Object.keys(item).some((key) => !['id', 'name', 'description', 'birdIds'].includes(key));
    seen.add(item['id']);
    collections.push({ id: item['id'], name, description, birdIds });
  }
  return { state: { version: 1, discoveredBirdIds, collections }, repaired };
}

/** La validación de referencias se hace con el catálogo, fuera del adaptador. */
export function reconcileCatalogIds(
  state: CollectionSnapshot,
  known: ReadonlySet<string>,
): CollectionSnapshot {
  return {
    version: 1,
    discoveredBirdIds: state.discoveredBirdIds.filter((id) => known.has(id)),
    collections: state.collections.map((collection) => ({
      ...collection,
      birdIds: collection.birdIds.filter((id) => known.has(id)),
    })),
  };
}
