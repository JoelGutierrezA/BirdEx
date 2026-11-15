export type ReviewStatus = 'pending' | 'approved' | 'rejected';
export interface DemoUser {
  readonly id: string;
  readonly name: string;
  readonly status: 'active' | 'inactive';
  readonly role: 'observer' | 'admin';
  readonly discoveredBirdIds: readonly string[];
}
export interface DemoSighting {
  readonly id: string;
  readonly birdId: string;
  readonly observerId: string;
  readonly observedOn: string;
  readonly locationId: string;
  readonly photoReferenceId: string | null;
  readonly review: ReviewStatus;
}
export const REVIEW_LABELS: Readonly<Record<ReviewStatus, string>> = {
  pending: 'Pendiente',
  approved: 'Aprobado',
  rejected: 'Rechazado',
};
