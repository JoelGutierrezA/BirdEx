import { CatalogSnapshot, CatalogStorageIssue } from '../models/catalog-overlay';
export interface CatalogLoadResult {
  readonly snapshot: CatalogSnapshot;
  readonly raw: string | null;
  readonly issue: CatalogStorageIssue;
}
export abstract class CatalogStorage {
  abstract load(): CatalogLoadResult;
  abstract save(snapshot: CatalogSnapshot, expectedRaw: string | null): string;
}
