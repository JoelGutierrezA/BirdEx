import {
  EMPTY_SIGHTINGS,
  LocationInput,
  MAX_COMMENT_LENGTH,
  MAX_PLACE_LENGTH,
  PersonalSighting,
  SightingDraft,
  SightingError,
  SightingLocation,
  SightingsSnapshot,
} from './sighting';

export function localToday(now = new Date()): string {
  return `${now.getFullYear().toString().padStart(4, '0')}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${now.getDate().toString().padStart(2, '0')}`;
}

export function validObservationDate(value: string, today = localToday()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value > today) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1) return false;
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export function validCoordinates(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

export function parseLocation(input: LocationInput | null): SightingLocation | null {
  if (!input) return null;
  if (
    typeof input.latitude !== 'string' ||
    typeof input.longitude !== 'string' ||
    typeof input.name !== 'string'
  )
    throw new SightingError('invalid', 'Revisa las coordenadas o elige guardar sin ubicación.');
  const latitude = input.latitude.trim() ? Number(input.latitude.replace(',', '.')) : NaN;
  const longitude = input.longitude.trim() ? Number(input.longitude.replace(',', '.')) : NaN;
  if (!validCoordinates(latitude, longitude))
    throw new SightingError(
      'invalid',
      'Indica una latitud entre −90 y 90 y una longitud entre −180 y 180, o elige guardar sin ubicación.',
    );
  const name = input.name.trim();
  if (name.length > MAX_PLACE_LENGTH)
    throw new SightingError('invalid', 'El nombre del lugar admite hasta 120 caracteres.');
  return { latitude, longitude, name };
}

export function validateSightingDraft(
  draft: SightingDraft,
  knownBirdIds?: ReadonlySet<string>,
): SightingDraft {
  if (!validId(draft.birdId) || (knownBirdIds && !knownBirdIds.has(draft.birdId)))
    throw new SightingError('invalid', 'Selecciona una especie del catálogo.');
  if (!validObservationDate(draft.observedOn))
    throw new SightingError('invalid', 'Indica una fecha válida que no sea posterior a hoy.');
  if (typeof draft.comments !== 'string' || draft.comments.trim().length > MAX_COMMENT_LENGTH)
    throw new SightingError('invalid', 'Los comentarios admiten hasta 2000 caracteres.');
  const visibility = draft.visibility ?? 'private';
  const publicLocationMode = draft.publicLocationMode ?? 'approximate';
  if (
    !['private', 'public'].includes(visibility) ||
    !['approximate', 'hidden'].includes(publicLocationMode)
  )
    throw new SightingError('invalid', 'Revisa las preferencias de privacidad.');
  const location = draft.location;
  if (visibility === 'public' && !location)
    throw new SightingError(
      'invalid',
      'Para compartir necesitas una ubicación válida. Puedes guardar como privado sin coordenadas.',
    );
  if (
    location &&
    (!validCoordinates(location.latitude, location.longitude) ||
      typeof location.name !== 'string' ||
      location.name.trim().length > MAX_PLACE_LENGTH)
  )
    throw new SightingError('invalid', 'Revisa las coordenadas y el nombre del lugar.');
  return {
    visibility,
    publicLocationMode,
    birdId: draft.birdId,
    observedOn: draft.observedOn,
    comments: draft.comments.trim(),
    location: location
      ? { latitude: location.latitude, longitude: location.longitude, name: location.name.trim() }
      : null,
  };
}

export function validId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(value);
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Recupera entradas completas sin reescribir ni borrar datos dañados automáticamente. */
export function validateSightingsSnapshot(value: unknown): {
  snapshot: SightingsSnapshot;
  invalid: boolean;
} {
  if (
    !record(value) ||
    value['version'] !== 1 ||
    !Number.isSafeInteger(value['revision']) ||
    (value['revision'] as number) < 0 ||
    !Array.isArray(value['sightings']) ||
    !Array.isArray(value['pendingPhotoDeletes'])
  )
    return { snapshot: EMPTY_SIGHTINGS, invalid: true };
  const sightings: PersonalSighting[] = [];
  const seen = new Set<string>();
  let invalid = Object.keys(value).some(
    (key) => !['version', 'revision', 'sightings', 'pendingPhotoDeletes'].includes(key),
  );
  for (const item of value['sightings']) {
    try {
      if (
        !record(item) ||
        !validId(item['id']) ||
        seen.has(item['id']) ||
        (item['visibility'] !== undefined &&
          !['personal', 'private', 'public'].includes(item['visibility'] as string)) ||
        !Number.isSafeInteger(item['revision']) ||
        (item['revision'] as number) < 1 ||
        (item['photoId'] !== null && !validId(item['photoId'])) ||
        (item['location'] !== null && !record(item['location']))
      )
        throw new Error('invalid');
      const draft = validateSightingDraft({
        ...item,
        visibility: item['visibility'] === 'public' ? 'public' : 'private',
      } as unknown as SightingDraft);
      if (
        Object.keys(item).some(
          (key) =>
            ![
              'id',
              'visibility',
              'publicLocationMode',
              'revision',
              'photoId',
              'birdId',
              'observedOn',
              'comments',
              'location',
            ].includes(key),
        ) ||
        (record(item['location']) &&
          Object.keys(item['location']).some(
            (key) => !['latitude', 'longitude', 'name'].includes(key),
          ))
      )
        invalid = true;
      sightings.push({
        ...draft,
        id: item['id'],
        visibility: draft.visibility ?? 'private',
        photoId: item['photoId'] as string | null,
        revision: item['revision'] as number,
      });
      seen.add(item['id']);
    } catch {
      invalid = true;
    }
  }
  const referenced = new Set(
    sightings.flatMap((sighting) => (sighting.photoId ? [sighting.photoId] : [])),
  );
  const pendingPhotoDeletes = [...new Set(value['pendingPhotoDeletes'].filter(validId))].filter(
    (id) => !referenced.has(id),
  );
  invalid ||= pendingPhotoDeletes.length !== value['pendingPhotoDeletes'].length;
  return {
    snapshot: { version: 1, revision: value['revision'] as number, sightings, pendingPhotoDeletes },
    invalid,
  };
}

export function observationDateLabel(value: string): string {
  return new Intl.DateTimeFormat('es-CL', { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(`${value}T12:00:00Z`),
  );
}
