import {
  catalogDraft,
  catalogQuery,
  speciesKey,
  speciesStatus,
} from './catalog.dto.js';
const draft = {
  id: 'ave-prueba',
  commonName: 'Prueba',
  scientificName: 'Fixture',
  family: 'Fixture',
  description: 'Texto\ncon varias líneas.',
  habitatIds: ['bosque-nativo'],
  regionIds: [],
  photoReferenceId: '',
};
describe('Catalog DTO boundaries', () => {
  it('normalizes names and filters without interpreting SQL wildcards', () => {
    expect(catalogQuery({ q: 'CÓNDOR' }).q).toBe('condor');
    expect(catalogQuery({ q: "%' OR true --" }).q).toBe("%' or true --");
    expect(catalogDraft(draft)).toMatchObject({
      regionIds: [],
      distributionApproved: false,
    });
  });
  it.each([
    { role: 'administrador' },
    { minimum_location_mode: 'hidden' },
    { id: '../aves' },
    { id: 'x'.repeat(101) },
    { family: 'x'.repeat(101) },
    { description: 'x'.repeat(4001) },
    { habitatIds: [] },
    { habitatIds: ['bosque-nativo', 'bosque-nativo'] },
    { regionIds: ['CL-RM', 'CL-RM'] },
    { photoReferenceId: 'https://evil.test/image.jpg' },
    { distributionApproved: true },
    { distributionApproved: 'true' },
    { expectedUpdatedAt: 'invalid' },
    { commonName: ['array'] },
  ])('rejects malformed/privileged fields %j', (changes) => {
    expect(() => catalogDraft({ ...draft, ...changes })).toThrow();
  });
  it.each(['deleted', 'ACTIVE', null, {}, ''])(
    'rejects unsupported lifecycle status %j',
    (status) => expect(() => speciesStatus(status)).toThrow(),
  );
  it.each(['../ave', 'a/b', '', ['ave']])(
    'rejects invalid identifiers %j',
    (id) => expect(() => speciesKey(id)).toThrow(),
  );
});
