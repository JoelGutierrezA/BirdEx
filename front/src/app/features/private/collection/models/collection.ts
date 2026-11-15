export interface PersonalCollection {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly birdIds: readonly string[];
}

export interface CollectionDraft {
  readonly name: string;
  readonly description: string;
  readonly birdIds: readonly string[];
}

/** Un descubrimiento es un estado por especie; no es un registro de avistamiento. */
export interface CollectionSnapshot {
  readonly version: 1;
  readonly discoveredBirdIds: readonly string[];
  readonly collections: readonly PersonalCollection[];
}

export interface CollectionProgress {
  readonly total: number;
  readonly discovered: number;
  readonly pending: number;
  readonly percentage: number;
}

export interface CollectionView extends PersonalCollection {
  readonly kind: 'country' | 'region' | 'custom';
  readonly progress: CollectionProgress;
}

export type DiscoveryFilter = 'all' | 'discovered' | 'pending';

export const EMPTY_COLLECTION_SNAPSHOT: CollectionSnapshot = {
  version: 1,
  discoveredBirdIds: [],
  collections: [],
};

export const COLLECTION_NAME_MAX = 80;
export const COLLECTION_DESCRIPTION_MAX = 500;
