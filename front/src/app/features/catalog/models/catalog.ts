import { Country, Region } from '../../../shared/models/geography';
import { Bird, Habitat } from './bird';

export interface CatalogFilters {
  readonly q: string;
  readonly region: string;
  readonly habitat: string;
  readonly family: string;
}

export const EMPTY_FILTERS: CatalogFilters = {
  q: '',
  region: '',
  habitat: '',
  family: '',
};

export interface CatalogOptions {
  readonly countries: readonly Country[];
  readonly regions: readonly Region[];
  readonly habitats: readonly Habitat[];
  readonly families: readonly string[];
}

export interface CatalogState {
  readonly birds: readonly Bird[];
  readonly loading: boolean;
  readonly error: boolean;
}
