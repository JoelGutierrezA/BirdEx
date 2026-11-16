import { Observable } from 'rxjs';
import { Bird } from '../../../../shared/catalog/models/bird';
import { Photo } from '../../../../shared/models/photo';
import { PersonalSighting } from '../../sightings/models/sighting';
import { communityRepresentation } from '../../sightings/models/sighting-privacy';

export type SharedBird = Pick<Bird, 'id' | 'commonName' | 'scientificName' | 'photo'>;
export interface ObserverSource {
  readonly id: string;
  readonly name: string;
  readonly initials: string;
  readonly bio: string;
  readonly region: string;
  readonly profileVisibility: 'private' | 'public';
  readonly sightings: readonly (PersonalSighting & {
    readonly sharedComment?: string;
    readonly useCatalogPhoto?: boolean;
  })[];
}
/** Contrato de lectura sustituible por un adaptador HTTP en una etapa posterior. */
export abstract class CommunitySource {
  abstract observers(): Observable<readonly ObserverSource[]>;
}
export interface CommunitySighting {
  readonly id: string;
  readonly bird: SharedBird;
  readonly observedOn: string;
  readonly location: NonNullable<ReturnType<typeof communityRepresentation>>['location'];
  readonly sharedComment: string | null;
  readonly referencePhoto: Photo | null;
}
export interface SharedSpecies {
  readonly bird: SharedBird;
  readonly sightingCount: number;
}
export type ObserverSummary =
  | { readonly id: string; readonly state: 'private' }
  | {
      readonly id: string;
      readonly state: 'public';
      readonly name: string;
      readonly initials: string;
    };
export type CommunityProfile =
  | { readonly state: 'loading' | 'missing' | 'unavailable' }
  | { readonly state: 'private'; readonly id: string }
  | {
      readonly state: 'public';
      readonly id: string;
      readonly name: string;
      readonly initials: string;
      readonly bio: string;
      readonly region: string;
      readonly album: readonly SharedSpecies[];
      readonly sightings: readonly CommunitySighting[];
      readonly stats: { readonly species: number; readonly sightings: number };
    };

/** Registro público enriquecido con la identidad autorizada del observador. */
export interface CommunityFeedSighting extends CommunitySighting {
  readonly observer: { readonly id: string; readonly name: string; readonly initials: string };
}
export type CommunityFeed =
  | { readonly state: 'loading' | 'unavailable' }
  | { readonly state: 'ready'; readonly sightings: readonly CommunityFeedSighting[] };
