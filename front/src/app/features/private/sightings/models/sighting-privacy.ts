import { PersonalSighting } from './sighting';
import { validCoordinates, validId, validObservationDate } from './sighting-validation';

/** Elegibilidad local; nunca implica publicación. */
export function canAppearInCommunity(
  sighting: PersonalSighting | null | undefined,
  profileVisibility: 'private' | 'public',
  knownBirdIds: ReadonlySet<string>,
): boolean {
  return (
    !!sighting &&
    profileVisibility === 'public' &&
    sighting.visibility === 'public' &&
    validId(sighting.id) &&
    Number.isSafeInteger(sighting.revision) &&
    sighting.revision >= 1 &&
    knownBirdIds.has(sighting.birdId) &&
    validObservationDate(sighting.observedOn) &&
    !!sighting.location &&
    validCoordinates(sighting.location.latitude, sighting.location.longitude)
  );
}

/** Lista permitida: excluye originales, nombres de lugares, comentarios y fotos.
 * Todas las especies reciben protección, sin clasificación automática de sensibilidad.
 * La celda de 0,1° representa un área aproximada, nunca una posición exacta.
 */
export function communityRepresentation(
  sighting: PersonalSighting | null | undefined,
  profileVisibility: 'private' | 'public',
  knownBirdIds: ReadonlySet<string>,
) {
  if (!canAppearInCommunity(sighting, profileVisibility, knownBirdIds)) return null;
  const record = sighting!;
  const location =
    record.publicLocationMode === 'hidden'
      ? null
      : {
          latitude: Math.min(
            89.95,
            Math.max(-89.95, Math.floor(record.location!.latitude * 10) / 10 + 0.05),
          ),
          longitude: Math.min(
            179.95,
            Math.max(-179.95, Math.floor(record.location!.longitude * 10) / 10 + 0.05),
          ),
          approximate: true as const,
          precisionDegrees: 0.1,
        };
  return { id: record.id, birdId: record.birdId, observedOn: record.observedOn, location };
}
