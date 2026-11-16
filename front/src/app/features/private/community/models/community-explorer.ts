import { normalizeSearch } from '../../../../shared/catalog/services/catalog-filter';
import { CommunityFeedSighting } from './community';
export interface ExplorerSighting extends CommunityFeedSighting {
  readonly publicRegionId: string | null;
}
export type ExplorerData =
  | { readonly state: 'loading' | 'unavailable' }
  | {
      readonly state: 'ready';
      readonly sightings: readonly ExplorerSighting[];
      readonly geographyIssue: boolean;
    };
export interface CommunityFilters {
  readonly query: string;
  readonly speciesId: string;
  readonly regionId: string;
  readonly from: string;
  readonly to: string;
  readonly order: 'newest' | 'oldest';
}
export const EMPTY_COMMUNITY_FILTERS: CommunityFilters = {
  query: '',
  speciesId: '',
  regionId: '',
  from: '',
  to: '',
  order: 'newest',
};
export const COMMUNITY_PAGE_SIZE = 10;
/** Opera exclusivamente sobre DTO públicos; nunca recibe coordenadas personales. */
export function selectCommunityPage(
  records: readonly ExplorerSighting[],
  filters: CommunityFilters,
  requestedPage = 1,
) {
  const query = normalizeSearch(filters.query);
  const filtered = records.filter(
    (record) =>
      (!query ||
        normalizeSearch(record.bird.commonName + ' ' + record.bird.scientificName).includes(
          query,
        )) &&
      (!filters.speciesId || record.bird.id === filters.speciesId) &&
      (!filters.regionId || record.publicRegionId === filters.regionId) &&
      (!filters.from || record.observedOn >= filters.from) &&
      (!filters.to || record.observedOn <= filters.to),
  );
  filtered.sort(
    (a, b) =>
      (filters.order === 'oldest'
        ? a.observedOn.localeCompare(b.observedOn)
        : b.observedOn.localeCompare(a.observedOn)) ||
      a.observer.id.localeCompare(b.observer.id) ||
      a.id.localeCompare(b.id),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / COMMUNITY_PAGE_SIZE));
  const page = Math.min(
    pages,
    Math.max(1, Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 1),
  );
  return {
    sightings: filtered.slice((page - 1) * COMMUNITY_PAGE_SIZE, page * COMMUNITY_PAGE_SIZE),
    total: filtered.length,
    page,
    pages,
  };
}
