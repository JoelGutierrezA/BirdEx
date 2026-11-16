import { TestBed } from '@angular/core/testing';
import { DEMO_SIGHTINGS, DEMO_USERS } from '../data/admin-demo.mock';
import { AdminDemoService } from './admin-demo.service';
import { EXPLORATION_LOCATIONS } from '../../map/data/locations.mock';
import { BIRDS } from '../../../../shared/catalog/data/birds.mock';
describe('Isolated administrative demonstration data', () => {
  it('derives counts from consistent mock records and observers', () => {
    const service = TestBed.inject(AdminDemoService);
    expect(service.users).toHaveLength(3);
    expect(service.sightings()).toHaveLength(4);
    expect(service.pending()).toBe(2);
    for (const record of service.sightings()) {
      expect(service.users.some((user) => user.id === record.observerId)).toBe(true);
      expect(BIRDS.some((bird) => bird.id === record.birdId)).toBe(true);
      expect(EXPLORATION_LOCATIONS.some((place) => place.id === record.locationId)).toBe(true);
    }
    expect(service.sightingCount('demo-sur')).toBe(2);
    expect(service.observerName('demo-sur')).toBe('Observadora Sur');
  });
  it('simulates review status without mutating mock sources or personal records', () => {
    const before = JSON.stringify({ DEMO_SIGHTINGS, DEMO_USERS }),
      service = TestBed.inject(AdminDemoService);
    service.review('demo-encuentro-1', 'approved');
    expect(service.pending()).toBe(1);
    expect(service.sightings()[0].review).toBe('approved');
    service.review('demo-encuentro-1', 'rejected');
    expect(service.pending()).toBe(1);
    expect(JSON.stringify({ DEMO_SIGHTINGS, DEMO_USERS })).toBe(before);
    TestBed.resetTestingModule();
    expect(TestBed.inject(AdminDemoService).pending()).toBe(2);
  });
  it('rejects unknown records and statuses without changing the review queue', () => {
    const service = TestBed.inject(AdminDemoService);
    expect(() => service.review('missing', 'approved')).toThrow();
    expect(() => service.review('demo-encuentro-1', 'publish' as never)).toThrow();
    expect(service.sightings()).toEqual(DEMO_SIGHTINGS);
  });
});
