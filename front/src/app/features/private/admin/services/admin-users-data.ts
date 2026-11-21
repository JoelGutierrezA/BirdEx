import { InjectionToken, inject, type Signal } from '@angular/core';
import { AuthService } from '../../../../shared/auth/auth.service';
import {
  AdminUsersService,
  type AdminUser,
  type UserCreate,
  type UserEdit,
  type UserPage,
} from './admin-users.service';
import { DemoAdminUsersService } from './demo-admin-users.service';
export interface AdminUsersData {
  list(filters: { q: string; status: string; role: string; page: number }): Promise<UserPage>;
  get(id: string): Promise<AdminUser>;
  create(input: UserCreate): Promise<AdminUser>;
  edit(id: string, input: UserEdit): Promise<AdminUser>;
  status(id: string, status: 'active' | 'suspended'): Promise<AdminUser>;
  remove(
    id: string,
  ): Promise<{ user: AdminUser; deletion: 'pending' | 'simulated'; message: string }>;
  reset?(): Promise<void>;
  discoveredNames?(id: string): string[];
  storageIssue?: Signal<string>;
}
export const ADMIN_USERS_DATA = new InjectionToken<AdminUsersData>('Administrative users data', {
  providedIn: 'root',
  factory: () =>
    inject(AuthService).real ? inject(AdminUsersService) : inject(DemoAdminUsersService),
});
