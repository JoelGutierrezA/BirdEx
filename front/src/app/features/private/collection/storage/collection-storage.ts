import { Observable } from 'rxjs';
import { CollectionSnapshot } from '../models/collection';

export interface CollectionLoadResult {
  readonly state: CollectionSnapshot;
  readonly issue: 'invalid' | 'unavailable' | null;
}

/** Contrato asíncrono: una API futura puede reemplazar el adaptador local. */
export abstract class CollectionStorage {
  abstract load(): Observable<CollectionLoadResult>;
  abstract save(state: CollectionSnapshot): Observable<boolean>;
  abstract removePersonalData(): Observable<boolean>;
}
