import { Injectable } from '@angular/core';
import { of } from 'rxjs';
import { CommunitySource, ObserverSource } from '../models/community';
import { PersonalSighting } from '../../sightings/models/sighting';

/** Personas, fechas, comentarios y puntos inventados: no son observaciones reales. */
const encounter = (
  id: string,
  birdId: string,
  observedOn: string,
  extras: Partial<PersonalSighting & { sharedComment: string; useCatalogPhoto: boolean }> = {},
) => ({
  id,
  birdId,
  observedOn,
  revision: 1,
  visibility: 'public' as const,
  photoId: null,
  comments: '',
  location: { latitude: -33.45678, longitude: -70.65432, name: 'Punto ficticio de demostración' },
  ...extras,
});
export const MOCK_OBSERVERS: readonly ObserverSource[] = [
  {
    id: 'demo-brisa',
    name: 'Brisa del Bosque',
    initials: 'BB',
    bio: 'Personaje ficticio que disfruta los cantos del bosque.',
    region: 'Los Lagos, Chile · demo',
    profileVisibility: 'public',
    sightings: [
      encounter('brisa-1', 'chucao', '2025-01-08', {
        useCatalogPhoto: true,
        sharedComment: 'Ejemplo ficticio: un canto entre los árboles.',
      }),
      encounter('brisa-2', 'chucao', '2025-03-12', { publicLocationMode: 'hidden' }),
      encounter('brisa-3', 'chincol', '2025-02-10', { useCatalogPhoto: true }),
      encounter('brisa-privado', 'condor-andino', '2025-04-01', {
        visibility: 'private',
        comments: 'Comentario personal excluido',
      }),
    ],
  },
  {
    id: 'demo-horizonte',
    name: 'Horizonte Austral',
    initials: 'HA',
    bio: 'Observador ficticio de paisajes abiertos. Ejemplos sin fotografías de encuentros.',
    region: 'Chile · demo',
    profileVisibility: 'public',
    sightings: [
      encounter('horizonte-1', 'condor-andino', '2025-05-15'),
      encounter('horizonte-2', 'queltehue', '2025-04-09', {
        publicLocationMode: 'hidden',
        sharedComment: 'Ejemplo ficticio sin ubicación pública visible.',
      }),
    ],
  },
  {
    id: 'demo-alba',
    name: 'Alba del Sendero',
    initials: 'AS',
    bio: 'Personaje ficticio que todavía no comparte encuentros.',
    region: 'Chile · demo',
    profileVisibility: 'public',
    sightings: [],
  },
  {
    id: 'demo-reserva',
    name: 'Reserva del Sur',
    initials: 'RS',
    bio: 'Descripción privada',
    region: 'Región privada',
    profileVisibility: 'private',
    sightings: [encounter('reserva-1', 'chucao', '2025-06-01')],
  },
];
@Injectable({ providedIn: 'root' })
export class MockCommunitySource extends CommunitySource {
  observers() {
    return of(MOCK_OBSERVERS);
  }
}
