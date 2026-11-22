import { Injectable, InjectionToken, Injector, computed, inject, signal } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { APP_ENVIRONMENT } from '../../config/app-environment';
import { DemoSessionService } from '../../session/demo-session.service';
import { realAuthAllowed } from '../../session/demo-access';
import { AuthService } from '../../auth/auth.service';
import { CatalogOptions } from '../models/catalog';
import { Bird } from '../models/bird';
export const REAL_CATALOG = new InjectionToken('Real catalog selection', {
  providedIn: 'root',
  factory: () => {
    const env = inject(APP_ENVIRONMENT),
      demo = inject(DemoSessionService);
    return computed(() => realAuthAllowed(env) && !demo.isActive());
  },
});
export interface RealCatalogOptions extends CatalogOptions {
  photos: readonly { id: string; commonName: string; photo: Bird['photo'] }[];
}
@Injectable({ providedIn: 'root' })
export class CatalogApiService {
  private readonly env = inject(APP_ENVIRONMENT);
  private readonly real = inject(REAL_CATALOG);
  private readonly injector = inject(Injector);
  readonly error = signal('');
  readonly updates = new BehaviorSubject(0);
  invalidate() {
    this.updates.next(this.updates.value + 1);
  }
  async read<T>(path: string): Promise<T> {
    if (!this.real()) throw new Error('La demostración no utiliza el catálogo real.');
    try {
      const response = await fetch(`${this.env.apiBaseUrl.replace(/\/$/, '')}/catalog/${path}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok)
        throw Object.assign(
          new Error('No se pudo consultar el catálogo real. Reintenta la consulta.'),
          { status: response.status },
        );
      const value = (await response.json()) as T;
      if (!this.real()) throw new Error('La sesión del catálogo cambió.');
      this.error.set('');
      return value;
    } catch (error) {
      this.error.set(
        error instanceof Error ? error.message : 'El catálogo real no está disponible.',
      );
      throw error;
    }
  }
  options() {
    return this.read<RealCatalogOptions>('options');
  }
  async detail(id: string): Promise<Bird | undefined> {
    try {
      return await this.read<Bird>(`species/${encodeURIComponent(id)}`);
    } catch (error) {
      if ((error as { status?: number }).status === 404) {
        this.error.set('');
        return undefined;
      }
      throw error;
    }
  }
  admin<T>(path = '', method = 'GET', body?: unknown) {
    if (!this.real())
      return Promise.reject<T>(
        new Error('La demostración no puede ejecutar operaciones editoriales reales.'),
      );
    return this.injector.get(AuthService).adminCatalogApi<T>(path, method, body);
  }
  async listAll<T>(admin: boolean, filters: Record<string, string> = {}): Promise<readonly T[]> {
    const items: T[] = [];
    for (let page = 1; page <= 100; page++) {
      const query = new URLSearchParams({ ...filters, page: String(page), limit: '100' });
      const result = await (admin
        ? this.admin<{ items: T[]; total: number }>(`?${query}`)
        : this.read<{ items: T[]; total: number }>(`species?${query}`));
      if (!this.real()) throw new Error('La sesión del catálogo cambió.');
      if (!Array.isArray(result.items) || !Number.isSafeInteger(result.total) || result.total < 0)
        throw new Error('Respuesta de catálogo inválida.');
      items.push(...result.items);
      if (items.length >= result.total) return items;
      if (!result.items.length)
        throw new Error('El catálogo cambió durante la consulta. Reintenta.');
    }
    throw new Error('Refina los filtros para consultar este catálogo.');
  }
}
