import { Injectable, inject } from '@angular/core';
import { AuthService } from '../../../../shared/auth/auth.service';
export type UserRole = 'usuario' | 'administrador';
export type UserStatus = 'active' | 'pending_legal' | 'suspended' | 'deleting' | 'deleted';
export interface AdminUser {
  id: string;
  username: string;
  publicName: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string | null;
  discoveredCount: number | null;
  sightingCount: number | null;
}
export interface UserPage {
  items: AdminUser[];
  total: number;
  page: number;
  limit: number;
}
export interface UserEdit {
  username: string;
  publicName: string;
  role: UserRole;
}
export interface UserCreate extends UserEdit {
  email: string;
  status: 'active' | 'suspended';
}
@Injectable({ providedIn: 'root' })
export class AdminUsersService {
  private readonly auth = inject(AuthService);
  list(filters: { q: string; status: string; role: string; page: number }) {
    const query = new URLSearchParams({ ...filters, page: String(filters.page), limit: '10' });
    return this.auth.adminUsersApi<UserPage>(`?${query}`);
  }
  get(id: string) {
    return this.auth.adminUsersApi<AdminUser>(`/${id}`);
  }
  create(input: UserCreate) {
    return this.auth.adminUsersApi<AdminUser>('', 'POST', input);
  }
  edit(id: string, input: UserEdit) {
    return this.auth.adminUsersApi<AdminUser>(`/${id}`, 'PATCH', input);
  }
  status(id: string, status: 'active' | 'suspended') {
    return this.auth.adminUsersApi<AdminUser>(`/${id}/status`, 'PATCH', { status });
  }
  remove(id: string) {
    return this.auth.adminUsersApi<{ user: AdminUser; deletion: 'pending'; message: string }>(
      `/${id}`,
      'DELETE',
    );
  }
}
