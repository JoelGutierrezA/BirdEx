import { EMPTY_SIGHTINGS } from './sighting';
import {
  localToday,
  parseLocation,
  validObservationDate,
  validateSightingDraft,
  validateSightingsSnapshot,
} from './sighting-validation';

describe('Personal sighting validation', () => {
  const draft = {
    birdId: 'chucao',
    observedOn: '2020-02-29',
    comments: ' Observación ',
    location: null,
  };
  it('uses the local calendar day rather than UTC for the default date', () => {
    expect(localToday(new Date(2026, 10, 15, 23, 59))).toBe('2026-11-15');
    expect(validObservationDate('2020-02-29', '2026-11-15')).toBe(true);
    for (const date of [
      '2021-02-29',
      '2026-11-16',
      '2026-13-01',
      '0000-01-01',
      '2026-11-00',
      '2026-1-01',
      'invalid',
    ])
      expect(validObservationDate(date, '2026-11-15')).toBe(false);
  });
  it('accepts minimal records and worldwide coordinates including zero', () => {
    expect(validateSightingDraft(draft, new Set(['chucao']))).toEqual({
      ...draft,
      comments: 'Observación',
      visibility: 'private',
      publicLocationMode: 'approximate',
    });
    expect(parseLocation(null)).toBeNull();
    expect(parseLocation({ latitude: '48,8566', longitude: '2.3522', name: ' París ' })).toEqual({
      latitude: 48.8566,
      longitude: 2.3522,
      name: 'París',
    });
    expect(parseLocation({ latitude: '0', longitude: '0', name: '' })).toMatchObject({
      latitude: 0,
      longitude: 0,
    });
  });
  it.each([
    ['', '0'],
    ['91', '0'],
    ['0', '-181'],
    ['NaN', '2'],
    ['Infinity', '0'],
  ])('rejects invalid coordinates %s,%s', (latitude, longitude) => {
    expect(() => parseLocation({ latitude, longitude, name: '' })).toThrow();
  });
  it('rejects unknown selected species, future dates and oversized text', () => {
    expect(() => validateSightingDraft(draft, new Set(['chincol']))).toThrow('especie');
    expect(() => validateSightingDraft({ ...draft, observedOn: '9999-12-31' })).toThrow('fecha');
    expect(() => validateSightingDraft({ ...draft, comments: 'a'.repeat(2001) })).toThrow('2000');
    expect(() => parseLocation({ latitude: '1', longitude: '2', name: 'x'.repeat(121) })).toThrow(
      '120',
    );
  });
  it('recovers complete entries, rejects public/duplicate/broken entries and protects referenced photos', () => {
    const record = { ...draft, id: 's1', visibility: 'personal', revision: 1, photoId: 'p1' };
    const result = validateSightingsSnapshot({
      version: 1,
      revision: 1,
      sightings: [
        record,
        record,
        { ...record, id: 's2', visibility: 'public' },
        { ...record, id: 's3', location: { latitude: 91, longitude: 0, name: '' } },
      ],
      pendingPhotoDeletes: ['p1', 'unused', 'unused'],
    });
    expect(result.invalid).toBe(true);
    expect(result.snapshot.sightings).toHaveLength(1);
    expect(result.snapshot.sightings[0].photoId).toBe('p1');
    expect(result.snapshot.pendingPhotoDeletes).toEqual(['unused']);
    expect(validateSightingsSnapshot({ version: 9 }).snapshot).toEqual(EMPTY_SIGHTINGS);
  });
});
