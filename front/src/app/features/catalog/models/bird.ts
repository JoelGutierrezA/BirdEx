import { GeographicAssociation } from '../../../shared/models/geography';
import { Photo } from '../../../shared/models/photo';

export interface Habitat {
  readonly id: string;
  readonly name: string;
}

export interface Bird {
  readonly id: string;
  readonly commonName: string;
  readonly scientificName: string;
  readonly description: string;
  readonly family: string;
  /** El primer hábitat es el principal en las tarjetas. */
  readonly habitatIds: readonly string[];
  /** Asociaciones demostrativas, no una distribución exhaustiva. */
  readonly locations: readonly GeographicAssociation[];
  readonly photo: Photo | null;
  readonly conservation?: {
    readonly label: string;
    readonly scope: 'global' | 'national';
    readonly sourceUrl: string;
    readonly checkedAt: string;
  };
}
