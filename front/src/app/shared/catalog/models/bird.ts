import { GeographicAssociation } from '../../models/geography';
import { Photo } from '../../models/photo';

export interface Habitat {
  readonly id: string;
  readonly name: string;
}

export interface Bird {
  readonly databaseId?: string;
  readonly status?: 'active' | 'hidden' | 'archived';
  readonly updatedAt?: string;
  readonly historical?: boolean;
  readonly photoReferenceId?: string;
  readonly distributionSource?: string;
  readonly distributionApproved?: boolean;
  readonly id: string;
  readonly commonName: string;
  readonly scientificName: string;
  readonly description: string;
  readonly family: string;
  /** El primer hábitat es el principal en las tarjetas. */
  readonly habitatIds: readonly string[];
  /** Demostrativas en demo; aprobadas editorialmente en real. No son distribuciones exhaustivas. */
  readonly locations: readonly GeographicAssociation[];
  readonly photo: Photo | null;
  readonly conservation?: {
    readonly label: string;
    readonly scope: 'global' | 'national';
    readonly sourceUrl: string;
    readonly checkedAt: string;
  };
}
