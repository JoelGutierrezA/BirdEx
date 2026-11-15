import { Injectable, inject, signal } from '@angular/core';
import { CollectionService } from '../../collection/services/collection.service';
import { SightingsService } from '../../sightings/services/sightings.service';

export interface PersonalDataEraseResult {
  readonly collectionsDeleted: boolean;
  readonly sightingsDeleted: boolean;
  readonly photosDeleted: boolean;
  readonly complete: boolean;
}

@Injectable({ providedIn: 'root' })
export class PersonalDataService {
  private readonly collection = inject(CollectionService);
  private readonly sightings = inject(SightingsService);
  private readonly running = signal(false);
  readonly busy = this.running.asReadonly();

  /** La UI debe obtener confirmación explícita antes de invocar esta acción. */
  async erase(): Promise<PersonalDataEraseResult> {
    if (this.running()) throw new Error('La eliminación ya está en curso.');
    this.running.set(true);
    let collectionsDeleted = false,
      sightingsDeleted = false,
      photosDeleted = false;
    try {
      try {
        collectionsDeleted = await this.collection.erasePersonalData();
      } catch {
        /* Se informa por almacén. */
      }
      try {
        photosDeleted = await this.sightings.erasePersonalData();
        sightingsDeleted = true;
      } catch {
        /* Si no se borra el historial, sus fotos permanecen intactas. */
      }
      return {
        collectionsDeleted,
        sightingsDeleted,
        photosDeleted,
        complete: collectionsDeleted && sightingsDeleted && photosDeleted,
      };
    } finally {
      this.running.set(false);
    }
  }
}
