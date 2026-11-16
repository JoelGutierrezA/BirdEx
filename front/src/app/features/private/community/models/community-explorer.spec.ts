import { BIRDS } from '../../../../shared/catalog/data/birds.mock';
import { MOCK_OBSERVERS } from '../data/observers.mock';
import { projectProfile } from '../services/community.service';
import {
  EMPTY_COMMUNITY_FILTERS,
  ExplorerSighting,
  selectCommunityPage,
} from './community-explorer';
const profile = projectProfile(MOCK_OBSERVERS[0], BIRDS);
if (profile.state !== 'public') throw new Error('Expected public');
const records: ExplorerSighting[] = profile.sightings.map((record) => ({
  ...record,
  observer: { id: profile.id, name: profile.name, initials: profile.initials },
  publicRegionId: record.location ? 'CL-RM' : null,
}));
describe('Community filtering and local pagination', () => {
  it('combines accent-insensitive common/scientific search, species, region and inclusive dates', () => {
    expect(
      selectCommunityPage(records, {
        ...EMPTY_COMMUNITY_FILTERS,
        query: 'Scelorchilus rubecula',
        speciesId: 'chucao',
        regionId: 'CL-RM',
        from: '2025-01-08',
        to: '2025-01-08',
      }).total,
    ).toBe(1);
    expect(
      selectCommunityPage(records, { ...EMPTY_COMMUNITY_FILTERS, query: 'CHUCAO' }).total,
    ).toBe(2);
    expect(
      selectCommunityPage(records, {
        ...EMPTY_COMMUNITY_FILTERS,
        query: 'chincol',
        speciesId: 'chucao',
      }).total,
    ).toBe(0);
    expect(
      selectCommunityPage(records, { ...EMPTY_COMMUNITY_FILTERS, regionId: 'CL-LL' }).total,
    ).toBe(0);
    expect(
      selectCommunityPage(records, {
        ...EMPTY_COMMUNITY_FILTERS,
        regionId: 'CL-RM',
      }).sightings.every((record) => record.location),
    ).toBe(true);
  });
  it('sorts before paging, clamps stale pages and preserves its source', () => {
    const source = Array.from({ length: 23 }, (_, i) => ({
      ...records[0],
      id: 'test-' + i.toString().padStart(2, '0'),
      observedOn: '2025-01-' + (i + 1).toString().padStart(2, '0'),
    }));
    const snapshot = structuredClone(source);
    const first = selectCommunityPage(source, EMPTY_COMMUNITY_FILTERS);
    expect(first.sightings).toHaveLength(10);
    expect(first.pages).toBe(3);
    expect(first.sightings[0].observedOn).toBe('2025-01-23');
    expect(selectCommunityPage(source, EMPTY_COMMUNITY_FILTERS, 3).sightings).toHaveLength(3);
    expect(selectCommunityPage(source, EMPTY_COMMUNITY_FILTERS, 100).page).toBe(3);
    expect(selectCommunityPage(source, EMPTY_COMMUNITY_FILTERS, -10).page).toBe(1);
    expect(
      selectCommunityPage(source, { ...EMPTY_COMMUNITY_FILTERS, order: 'oldest' }).sightings[0]
        .observedOn,
    ).toBe('2025-01-01');
    expect(selectCommunityPage([], EMPTY_COMMUNITY_FILTERS, 2)).toMatchObject({
      page: 1,
      pages: 1,
      total: 0,
      sightings: [],
    });
    expect(source).toEqual(snapshot);
  });
});
