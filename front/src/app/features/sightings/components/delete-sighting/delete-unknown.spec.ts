import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { COLLECTION_STORAGE } from '../../../collection/services/collection.service';
import { EMPTY_COLLECTION_SNAPSHOT } from '../../../collection/models/collection';
import { PersonalSighting } from '../../models/sighting';
import { SIGHTING_REPOSITORY, SightingsService } from '../../services/sightings.service';
import { DeleteSighting } from './delete-sighting';

it('allows deleting a recovered record whose species is outside the current catalog', async () => {
  const record: PersonalSighting = {
    id: 's1',
    revision: 1,
    visibility: 'personal',
    birdId: 'removed-species',
    observedOn: '2020-01-01',
    location: null,
    comments: '',
    photoId: null,
  };
  const remove = vi.fn(async () => ({ sightings: [], issue: null, cleanupPending: false }));
  TestBed.configureTestingModule({
    providers: [
      {
        provide: SIGHTING_REPOSITORY,
        useValue: {
          load: async () => ({ sightings: [record], issue: null, cleanupPending: false }),
          remove,
        },
      },
      {
        provide: COLLECTION_STORAGE,
        useValue: {
          load: () => of({ state: EMPTY_COLLECTION_SNAPSHOT, issue: null }),
          save: () => of(true),
        },
      },
    ],
  });
  const service = TestBed.inject(SightingsService);
  await service.ready;
  const fixture = TestBed.createComponent(DeleteSighting);
  fixture.componentRef.setInput('record', record);
  await fixture.whenStable();
  expect(fixture.nativeElement.querySelector('input[type="checkbox"]')).toBeNull();
  fixture.nativeElement.querySelector('.confirm').click();
  await vi.waitFor(() => expect(remove).toHaveBeenCalled());
  expect(service.records()).toHaveLength(0);
});
