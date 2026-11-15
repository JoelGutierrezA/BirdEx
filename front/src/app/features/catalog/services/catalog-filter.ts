import { Bird } from '../models/bird';
import { CatalogFilters } from '../models/catalog';

export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .trim()
    .replace(/\s+/g, ' ');
}

/** Todos los filtros se combinan con AND; la búsqueda admite tildes y mayúsculas. */
export function filterBirds(
  birds: readonly Bird[],
  filters: Partial<CatalogFilters> = {},
): readonly Bird[] {
  const query = normalizeSearch(filters.q ?? '');
  return birds.filter(
    (bird) =>
      (!query ||
        normalizeSearch(bird.commonName).includes(query) ||
        normalizeSearch(bird.scientificName).includes(query)) &&
      (!filters.region ||
        bird.locations.some((location) => location.regionId === filters.region)) &&
      (!filters.habitat || bird.habitatIds.includes(filters.habitat)) &&
      (!filters.family || bird.family === filters.family),
  );
}
