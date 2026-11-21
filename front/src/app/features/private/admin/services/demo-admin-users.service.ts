import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { APP_ENVIRONMENT } from '../../../../shared/config/app-environment';
import { demoAccessAllowed } from '../../../../shared/session/demo-access';
import { DEMO_USERS, DEMO_SIGHTINGS } from '../data/admin-demo.mock';
import { BIRDS } from '../../../../shared/catalog/data/birds.mock';
import type { AdminUser, UserCreate, UserEdit, UserPage } from './admin-users.service';

export const DEMO_ADMIN_USERS_KEY = 'birdex.demo.admin-users.v1';
export const DEMO_ADMIN_ACTOR = 'demo-admin';
interface Record {
  user: AdminUser;
  discoveredBirdIds: string[];
}
@Injectable({ providedIn: 'root' })
export class DemoAdminUsersService {
  private readonly environment = inject(APP_ENVIRONMENT);
  private readonly document = inject(DOCUMENT);
  private readonly state = signal<Record[]>(this.original());
  readonly storageIssue = signal('');
  constructor() {
    if (!demoAccessAllowed(this.environment)) return;
    try {
      const text = this.storage().getItem(DEMO_ADMIN_USERS_KEY);
      if (!text) return;
      const saved = JSON.parse(text) as {
        version?: unknown;
        expiresAt?: unknown;
        records?: unknown;
      };
      if (
        saved.version !== 1 ||
        typeof saved.expiresAt !== 'number' ||
        saved.expiresAt <= Date.now() ||
        !this.validRecords(saved.records)
      ) {
        this.storageIssue.set(
          'Se restablecieron los usuarios de prueba porque su copia local venció o no era válida.',
        );
        return;
      }
      this.state.set(saved.records);
    } catch {
      this.storageIssue.set(
        'La copia local de usuarios de prueba no está disponible. Los cambios permanecerán en memoria.',
      );
    }
  }
  private original(): Record[] {
    return DEMO_USERS.map((user) => ({
      user: {
        id: user.id,
        username: user.id.replace('demo-', ''),
        publicName: user.name,
        role: user.role === 'admin' ? 'administrador' : 'usuario',
        status: user.id === DEMO_ADMIN_ACTOR || user.status === 'active' ? 'active' : 'suspended',
        createdAt: null,
        discoveredCount: user.discoveredBirdIds.length,
        sightingCount: DEMO_SIGHTINGS.filter((s) => s.observerId === user.id).length,
      },
      discoveredBirdIds: [...user.discoveredBirdIds],
    }));
  }
  private allowed() {
    if (!demoAccessAllowed(this.environment))
      throw new Error('Los datos de prueba no están disponibles en este modo.');
  }
  private storage() {
    const storage = this.document.defaultView?.localStorage;
    if (!storage) throw new Error('Local storage unavailable');
    return storage;
  }
  private validRecords(value: unknown): value is Record[] {
    if (!Array.isArray(value) || value.length < 1 || value.length > 500) return false;
    const ids = new Set<string>(),
      names = new Set<string>();
    for (const row of value) {
      const u = row?.user as AdminUser | undefined;
      if (
        !u ||
        typeof u.id !== 'string' ||
        !/^demo-[a-zA-Z0-9-]{1,80}$/.test(u.id) ||
        ids.has(u.id) ||
        typeof u.username !== 'string' ||
        !/^[A-Za-z0-9_]{3,40}$/.test(u.username) ||
        names.has(u.username.toLowerCase()) ||
        typeof u.publicName !== 'string' ||
        !u.publicName.trim() ||
        u.publicName.length > 100 ||
        !['usuario', 'administrador'].includes(u.role) ||
        !['active', 'suspended'].includes(u.status) ||
        !(
          u.createdAt === null ||
          (typeof u.createdAt === 'string' && Number.isFinite(Date.parse(u.createdAt)))
        ) ||
        !Array.isArray(row.discoveredBirdIds) ||
        !row.discoveredBirdIds.every(
          (id: unknown) => typeof id === 'string' && BIRDS.some((b) => b.id === id),
        )
      )
        return false;
      if (
        u.discoveredCount !== row.discoveredBirdIds.length ||
        u.sightingCount !== DEMO_SIGHTINGS.filter((s) => s.observerId === u.id).length
      )
        return false;
      ids.add(u.id);
      names.add(u.username.toLowerCase());
    }
    return value.some(
      (row) =>
        row.user.id === DEMO_ADMIN_ACTOR &&
        row.user.role === 'administrador' &&
        row.user.status === 'active',
    );
  }
  private persist(records: Record[]) {
    this.state.set(records);
    try {
      this.storage().setItem(
        DEMO_ADMIN_USERS_KEY,
        JSON.stringify({ version: 1, expiresAt: Date.now() + 24 * 60 * 60 * 1000, records }),
      );
      this.storageIssue.set('');
    } catch {
      this.storageIssue.set(
        'No se pudo guardar la copia de prueba. Los cambios permanecerán en memoria hasta recargar.',
      );
    }
  }
  private find(id: string) {
    const record = this.state().find((row) => row.user.id === id);
    if (!record) throw new Error('Usuario de prueba no encontrado.');
    return record;
  }
  private validate(input: UserEdit, id?: string) {
    if (
      !/^[A-Za-z0-9_]{3,40}$/.test(input.username) ||
      !input.publicName.trim() ||
      input.publicName.length > 100 ||
      !['usuario', 'administrador'].includes(input.role)
    )
      throw new Error('Revisa el nombre de usuario, nombre público y rol.');
    if (
      this.state().some(
        (row) =>
          row.user.id !== id && row.user.username.toLowerCase() === input.username.toLowerCase(),
      )
    )
      throw new Error('El nombre de usuario de prueba ya está en uso.');
  }
  private protect(user: AdminUser, removesAdmin: boolean) {
    if (
      user.role === 'administrador' &&
      user.status === 'active' &&
      removesAdmin &&
      this.state().filter(
        (row) => row.user.role === 'administrador' && row.user.status === 'active',
      ).length <= 1
    )
      throw new Error('No puedes dejar los datos de prueba sin un administrador activo.');
    if (user.id === DEMO_ADMIN_ACTOR && removesAdmin)
      throw new Error(
        'No puedes desactivar, eliminar ni quitar el rol a tu propia cuenta de prueba.',
      );
  }
  async list(filters: {
    q: string;
    status: string;
    role: string;
    page: number;
  }): Promise<UserPage> {
    this.allowed();
    const q = filters.q.trim().toLocaleLowerCase('es');
    const users = this.state()
      .map((r) => r.user)
      .filter(
        (u) =>
          (!q || `${u.publicName} ${u.username} ${u.id}`.toLocaleLowerCase('es').includes(q)) &&
          (!filters.role || u.role === filters.role) &&
          (!filters.status || u.status === filters.status),
      );
    const page = Math.max(1, Math.min(filters.page, Math.max(1, Math.ceil(users.length / 10))));
    return {
      items: users.slice((page - 1) * 10, page * 10).map((u) => ({ ...u })),
      total: users.length,
      page,
      limit: 10,
    };
  }
  async get(id: string) {
    this.allowed();
    return { ...this.find(id).user };
  }
  async create(input: UserCreate) {
    this.allowed();
    this.validate(input);
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) ||
      input.email.length > 254 ||
      !['active', 'suspended'].includes(input.status)
    )
      throw new Error('Revisa el correo y el estado inicial.');
    if (this.state().length >= 500)
      throw new Error(
        'Se alcanzó el límite de usuarios de prueba. Restablece los datos para continuar.',
      );
    const user: AdminUser = {
      id: `demo-${globalThis.crypto.randomUUID()}`,
      username: input.username,
      publicName: input.publicName.trim(),
      role: input.role,
      status: input.status,
      createdAt: new Date().toISOString(),
      discoveredCount: 0,
      sightingCount: 0,
    };
    this.persist([{ user, discoveredBirdIds: [] }, ...this.state()]);
    return { ...user };
  }
  async edit(id: string, input: UserEdit) {
    this.allowed();
    this.validate(input, id);
    const record = this.find(id);
    this.protect(record.user, input.role !== 'administrador');
    const user = { ...record.user, ...input, publicName: input.publicName.trim() };
    this.persist(this.state().map((row) => (row.user.id === id ? { ...row, user } : row)));
    return { ...user };
  }
  async status(id: string, status: 'active' | 'suspended') {
    this.allowed();
    if (!['active', 'suspended'].includes(status)) throw new Error('Estado de prueba no válido.');
    const record = this.find(id);
    this.protect(record.user, status !== 'active');
    const user = { ...record.user, status };
    this.persist(this.state().map((row) => (row.user.id === id ? { ...row, user } : row)));
    return { ...user };
  }
  async remove(id: string) {
    this.allowed();
    const user = this.find(id).user;
    this.protect(user, true);
    this.persist(this.state().filter((row) => row.user.id !== id));
    return {
      user: { ...user },
      deletion: 'simulated' as const,
      message: 'Usuario de prueba eliminado solo en este navegador.',
    };
  }
  async reset() {
    this.allowed();
    this.storage().removeItem(DEMO_ADMIN_USERS_KEY);
    this.state.set(this.original());
    this.storageIssue.set('');
  }
  discoveredNames(id: string) {
    return this.find(id).discoveredBirdIds.map(
      (id) => BIRDS.find((b) => b.id === id)?.commonName ?? id,
    );
  }
  legacyUsers() {
    return this.state().map(({ user, discoveredBirdIds }) => ({
      id: user.id,
      name: user.publicName,
      status: user.status === 'active' ? ('active' as const) : ('inactive' as const),
      role: user.role === 'administrador' ? ('admin' as const) : ('observer' as const),
      discoveredBirdIds,
    }));
  }
}
