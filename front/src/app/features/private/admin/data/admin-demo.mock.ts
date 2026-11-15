import { DemoSighting, DemoUser } from '../models/admin-demo';
export const DEMO_USERS: readonly DemoUser[] = [
  {
    id: 'demo-norte',
    name: 'Observador demo Norte',
    status: 'active',
    role: 'observer',
    discoveredBirdIds: ['condor-andino', 'chincol'],
  },
  {
    id: 'demo-sur',
    name: 'Observadora demo Sur',
    status: 'active',
    role: 'observer',
    discoveredBirdIds: ['chucao', 'siete-colores', 'chincol'],
  },
  {
    id: 'demo-admin',
    name: 'Administrador de ejemplo',
    status: 'inactive',
    role: 'admin',
    discoveredBirdIds: ['chucao'],
  },
];
export const DEMO_SIGHTINGS: readonly DemoSighting[] = [
  {
    id: 'demo-encuentro-1',
    birdId: 'condor-andino',
    observerId: 'demo-norte',
    observedOn: '2026-02-10',
    locationId: 'region-CL-AP',
    photoReferenceId: 'condor-andino',
    review: 'pending',
  },
  {
    id: 'demo-encuentro-2',
    birdId: 'chucao',
    observerId: 'demo-sur',
    observedOn: '2026-02-12',
    locationId: 'region-CL-LL',
    photoReferenceId: 'chucao',
    review: 'approved',
  },
  {
    id: 'demo-encuentro-3',
    birdId: 'siete-colores',
    observerId: 'demo-sur',
    observedOn: '2026-02-14',
    locationId: 'humedal-batuco',
    photoReferenceId: 'siete-colores',
    review: 'pending',
  },
  {
    id: 'demo-encuentro-4',
    birdId: 'chincol',
    observerId: 'demo-norte',
    observedOn: '2026-02-15',
    locationId: 'region-CL-RM',
    photoReferenceId: null,
    review: 'rejected',
  },
];
