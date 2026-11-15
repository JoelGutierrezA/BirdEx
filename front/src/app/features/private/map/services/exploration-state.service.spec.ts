import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { ExplorationStateService } from './exploration-state.service';
import { ExplorationService } from './exploration.service';
import { provideHttpClient } from '@angular/common/http';
import { CHILE_CAMERA } from '../models/exploration';

describe('ExplorationStateService', () => {
  it('preserves location, filters and camera across page lifetimes and resets on request', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient()] });
    const state = TestBed.inject(ExplorationStateService);
    const location = (
      await firstValueFrom(TestBed.inject(ExplorationService).searchLocations('Batuco'))
    )[0];
    state.selectLocation(location);
    state.setFilters({ speciesId: 'siete-colores', habitatId: 'humedales' });
    state.setCamera({ center: [-70.84, -33.23], zoom: 13 });
    const reused = TestBed.inject(ExplorationStateService);
    expect(reused.locationId()).toBe('humedal-batuco');
    expect(reused.filters()).toEqual({ speciesId: 'siete-colores', habitatId: 'humedales' });
    expect(reused.camera()).toEqual({ center: [-70.84, -33.23], zoom: 13 });
    reused.reset();
    expect(state.locationId()).toBeNull();
    expect(state.filters()).toEqual({ speciesId: '', habitatId: '' });
    expect(state.camera()).toEqual(CHILE_CAMERA);
  });
});
