import { Injectable, computed, signal, inject } from '@angular/core';
import { DEMO_SIGHTINGS } from '../data/admin-demo.mock';
import { DemoAdminUsersService } from './demo-admin-users.service';
import { DemoSighting, REVIEW_LABELS, ReviewStatus } from '../models/admin-demo';
import { BIRDS } from '../../../../shared/catalog/data/birds.mock';
@Injectable({ providedIn: 'root' })
export class AdminDemoService {
  private readonly userData = inject(DemoAdminUsersService);
  get users() {
    return this.userData.legacyUsers();
  }
  private readonly state = signal<readonly DemoSighting[]>(
    DEMO_SIGHTINGS.map((record) => ({ ...record })),
  );
  readonly sightings = this.state.asReadonly();
  readonly pending = computed(
    () => this.sightings().filter((record) => record.review === 'pending').length,
  );
  readonly reviewLabels = REVIEW_LABELS;
  review(id: string, status: ReviewStatus): void {
    if (
      !Object.prototype.hasOwnProperty.call(REVIEW_LABELS, status) ||
      !this.sightings().some((record) => record.id === id)
    )
      throw new Error('El registro o el estado de revisión no es válido.');
    this.state.update((records) =>
      records.map((record) => (record.id === id ? { ...record, review: status } : record)),
    );
  }
  observerName(id: string): string {
    return this.users.find((user) => user.id === id)?.name ?? 'Observador de ejemplo';
  }
  sightingCount(id: string): number {
    return this.sightings().filter((record) => record.observerId === id).length;
  }
  photoReference(id: string) {
    return BIRDS.find((bird) => bird.id === id)?.photo ?? null;
  }
}
