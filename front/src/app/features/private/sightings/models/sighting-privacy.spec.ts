import { PersonalSighting } from './sighting';
import { canAppearInCommunity, communityRepresentation } from './sighting-privacy';
import { validateSightingDraft, validateSightingsSnapshot } from './sighting-validation';

const ids = new Set(['chucao']);
const record: PersonalSighting = {
  id: 's1',
  birdId: 'chucao',
  observedOn: '2020-01-01',
  comments: 'Nido privado',
  photoId: 'p1',
  revision: 1,
  visibility: 'public',
  location: { latitude: -33.45678, longitude: -70.65432, name: 'Nido exacto' },
};

describe('Reglas de privacidad locales', () => {
  it('exige perfil público, registro público existente, especie válida y coordenadas', () => {
    expect(canAppearInCommunity(record, 'public', ids)).toBe(true);
    for (const entry of [
      null,
      undefined,
      { ...record, visibility: 'private' as const },
      { ...record, location: null },
      { ...record, birdId: 'unknown' },
      { ...record, id: '' },
      { ...record, revision: 0 },
      { ...record, location: { ...record.location!, latitude: NaN } },
      { ...record, location: { ...record.location!, longitude: 181 } },
    ])
      expect(canAppearInCommunity(entry, 'public', ids)).toBe(false);
    expect(canAppearInCommunity(record, 'private', ids)).toBe(false);
  });
  it('rechaza público sin ubicación y permite privado sin coordenadas ni foto', () => {
    expect(() => validateSightingDraft({ ...record, location: null })).toThrow('ubicación');
    expect(
      validateSightingDraft({ ...record, visibility: undefined, location: null }).visibility,
    ).toBe('private');
  });
  it('migra registros sin visibilidad y personal sin perder fotos ni coordenadas', () => {
    for (const visibility of [undefined, 'personal']) {
      const result = validateSightingsSnapshot({
        version: 1,
        revision: 1,
        sightings: [{ ...record, visibility }],
        pendingPhotoDeletes: [],
      });
      expect(result.invalid).toBe(false);
      expect(result.snapshot.sightings[0]).toMatchObject({ ...record, visibility: 'private' });
    }
  });
  it('aproxima una copia y excluye datos personales de la representación pública', () => {
    const original = structuredClone(record);
    const result = communityRepresentation(record, 'public', ids)!;
    expect(Object.keys(result).sort()).toEqual(['birdId', 'id', 'location', 'observedOn']);
    expect(result.location?.approximate).toBe(true);
    expect(result.location?.latitude).not.toBe(record.location!.latitude);
    expect(result.location?.longitude).not.toBe(record.location!.longitude);
    expect(record).toEqual(original);
    expect(communityRepresentation(record, 'private', ids)).toBeNull();
    expect(
      communityRepresentation({ ...record, publicLocationMode: 'hidden' }, 'public', ids)?.location,
    ).toBeNull();
  });
  it('mantiene las coordenadas aproximadas dentro de los límites geográficos', () => {
    for (const latitude of [-90, 0, 90])
      for (const longitude of [-180, 0, 180]) {
        const result = communityRepresentation(
          { ...record, location: { latitude, longitude, name: '' } },
          'public',
          ids,
        )!;
        expect(Math.abs(result.location!.latitude)).toBeLessThanOrEqual(90);
        expect(Math.abs(result.location!.longitude)).toBeLessThanOrEqual(180);
      }
  });
});
