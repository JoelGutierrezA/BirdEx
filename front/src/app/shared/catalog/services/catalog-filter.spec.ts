import { BIRDS } from '../data/birds.mock';
import { filterBirds, normalizeSearch } from './catalog-filter';

describe('Catalog filters', () => {
  it('ignores accents, case and repeated whitespace', () => {
    expect(normalizeSearch('  PINGÜINO   DE HUMBOLDT  ')).toBe('pinguino de humboldt');
    expect(filterBirds(BIRDS, { q: '  CóNDOR  ' }).map((bird) => bird.id)).toEqual([
      'condor-andino',
    ]);
  });

  it.each([
    ['pinguino de humboldt', 'pinguino-de-humboldt'],
    ['MARTIN PESCADOR', 'martin-pescador'],
    ['Tachuris rubrigastra', 'siete-colores'],
    ['vultur', 'condor-andino'],
  ])('searches common and scientific names: %s', (q, id) => {
    expect(filterBirds(BIRDS, { q }).map((bird) => bird.id)).toEqual([id]);
  });

  it('matches any associated region and any habitat, including secondary habitats', () => {
    expect(
      filterBirds(BIRDS, { region: 'CL-RM' }).some((bird) => bird.id === 'siete-colores'),
    ).toBe(true);
    expect(
      filterBirds(BIRDS, { habitat: 'urbano' }).some((bird) => bird.id === 'picaflor-chico'),
    ).toBe(true);
  });

  it('combines all four filters with AND', () => {
    const filters = { q: 'colores', region: 'CL-RM', habitat: 'humedales', family: 'Tyrannidae' };
    expect(filterBirds(BIRDS, filters).map((bird) => bird.id)).toEqual(['siete-colores']);
    expect(filterBirds(BIRDS, { ...filters, habitat: 'costa' })).toEqual([]);
    expect(filterBirds(BIRDS, { ...filters, region: 'CL-MA' })).toEqual([]);
    expect(filterBirds(BIRDS, { ...filters, family: 'Picidae' })).toEqual([]);
  });

  it.each([
    { q: 'especie inexistente' },
    { region: 'XX-00' },
    { habitat: 'desconocido' },
    { family: 'Desconocida' },
  ])('returns an empty result for unmatched filters %j', (filters) => {
    expect(filterBirds(BIRDS, filters)).toEqual([]);
  });

  it('clears filters without mutating the source data', () => {
    const ids = BIRDS.map((bird) => bird.id);
    filterBirds(BIRDS, { region: 'CL-RM', q: 'chincol' });
    expect(filterBirds(BIRDS, { q: '   ', region: '', habitat: '', family: '' })).toHaveLength(12);
    expect(BIRDS.map((bird) => bird.id)).toEqual(ids);
  });
});
