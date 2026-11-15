import { Country, Region } from '../../../shared/models/geography';

export const COUNTRIES: readonly Country[] = [{ id: 'CL', name: 'Chile' }];

// Identificadores ISO 3166-2; el orden sigue el territorio de norte a sur.
export const CHILE_REGIONS: readonly Region[] = [
  { id: 'CL-AP', countryId: 'CL', name: 'Arica y Parinacota', shortName: 'Arica y Parinacota' },
  { id: 'CL-TA', countryId: 'CL', name: 'Tarapacá', shortName: 'Tarapacá' },
  { id: 'CL-AN', countryId: 'CL', name: 'Antofagasta', shortName: 'Antofagasta' },
  { id: 'CL-AT', countryId: 'CL', name: 'Atacama', shortName: 'Atacama' },
  { id: 'CL-CO', countryId: 'CL', name: 'Coquimbo', shortName: 'Coquimbo' },
  { id: 'CL-VS', countryId: 'CL', name: 'Valparaíso', shortName: 'Valparaíso' },
  { id: 'CL-RM', countryId: 'CL', name: 'Metropolitana de Santiago', shortName: 'Metropolitana' },
  {
    id: 'CL-LI',
    countryId: 'CL',
    name: 'Libertador General Bernardo O’Higgins',
    shortName: 'O’Higgins',
  },
  { id: 'CL-ML', countryId: 'CL', name: 'Maule', shortName: 'Maule' },
  { id: 'CL-NB', countryId: 'CL', name: 'Ñuble', shortName: 'Ñuble' },
  { id: 'CL-BI', countryId: 'CL', name: 'Biobío', shortName: 'Biobío' },
  { id: 'CL-AR', countryId: 'CL', name: 'La Araucanía', shortName: 'La Araucanía' },
  { id: 'CL-LR', countryId: 'CL', name: 'Los Ríos', shortName: 'Los Ríos' },
  { id: 'CL-LL', countryId: 'CL', name: 'Los Lagos', shortName: 'Los Lagos' },
  {
    id: 'CL-AI',
    countryId: 'CL',
    name: 'Aysén del General Carlos Ibáñez del Campo',
    shortName: 'Aysén',
  },
  {
    id: 'CL-MA',
    countryId: 'CL',
    name: 'Magallanes y de la Antártica Chilena',
    shortName: 'Magallanes',
  },
];
