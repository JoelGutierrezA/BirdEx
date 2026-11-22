import { InjectionToken, Injector, inject, type Signal } from '@angular/core';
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
  factory: () => {
    const auth = inject(AuthService),
      injector = inject(Injector);
    const demo = () => injector.get(DemoAdminUsersService);
    const source = (): AdminUsersData =>
      auth.usingRealSession() ? injector.get(AdminUsersService) : demo();
    return {
      list: (filters) => source().list(filters),
      get: (id) => source().get(id),
      create: (input) => source().create(input),
      edit: (id, input) => source().edit(id, input),
      status: (id, status) => source().status(id, status),
      remove: (id) => source().remove(id),
      reset: () => {
        if (auth.usingRealSession()) throw new Error('Solo disponible en demostración.');
        return demo().reset();
      },
      discoveredNames: (id) => (auth.usingRealSession() ? [] : demo().discoveredNames(id)),
      storageIssue: (() =>
        auth.usingRealSession() ? '' : demo().storageIssue()) as Signal<string>,
    };
  },
});
