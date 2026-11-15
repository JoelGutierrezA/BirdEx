import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { GeographicAssociation } from '../../../../shared/models/geography';

export type Coordinates = readonly [longitude: number, latitude: number];
export type LocationKind = 'region' | 'city' | 'national-park' | 'wetland' | 'reserve';

export interface ExplorationLocation extends GeographicAssociation {
  readonly id: string;
  readonly name: string;
  readonly kind: LocationKind;
  readonly center: Coordinates;
  readonly zoom: number;
}

export interface MapCamera {
  readonly center: Coordinates;
  readonly zoom: number;
}

export interface MapFocus extends MapCamera {
  readonly requestId: number;
}

export interface ExplorationFilters {
  readonly speciesId: string;
  readonly habitatId: string;
}

export type RegionBoundaries = FeatureCollection<
  Polygon | MultiPolygon,
  { countryId: string; regionId: string }
>;

export const CHILE_CAMERA: MapCamera = { center: [-71.2, -35.5], zoom: 3.5 };

export const LOCATION_KIND_LABELS: Readonly<Record<LocationKind, string>> = {
  region: 'Región',
  city: 'Ciudad',
  'national-park': 'Parque nacional',
  wetland: 'Humedal',
  reserve: 'Reserva nacional',
};
