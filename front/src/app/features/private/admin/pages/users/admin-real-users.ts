import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { AuthService } from '../../../../../shared/auth/auth.service';
import { type AdminUser, type UserRole, type UserPage } from '../../services/admin-users.service';
import { AdminConfirm } from '../../components/confirm-action/admin-confirm';
import { ADMIN_USERS_DATA } from '../../services/admin-users-data';
import { DEMO_ADMIN_ACTOR } from '../../services/demo-admin-users.service';

@Component({
  selector: 'app-admin-real-users',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, AdminConfirm],
  templateUrl: './admin-real-users.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .user-form {
      display: grid;
      gap: 0.8rem;
      max-width: 600px;
      margin-bottom: 1rem;
    }
    .user-form fieldset {
      border: 0;
      padding: 0;
      margin: 0;
      display: grid;
      gap: 0.8rem;
      min-width: 0;
    }
    @media (max-width: 700px) {
      .filters {
        display: grid;
        grid-template-columns: 1fr;
      }
      .filters input,
      .filters select {
        width: 100%;
      }
      .actions {
        gap: 0.6rem;
      }
    }
    .user-form label {
      display: grid;
      gap: 0.3rem;
    }
    input,
    select {
      min-height: 44px;
      max-width: 100%;
      border: 1px solid var(--color-control-border);
      border-radius: 7px;
      padding: 0.6rem;
      background: var(--color-surface);
      color: var(--color-text);
    }
    .filters {
      display: flex;
      flex-wrap: wrap;
      align-items: end;
      gap: 1rem;
      margin-bottom: 1rem;
    }
    .filters label {
      display: grid;
      gap: 0.3rem;
    }
    .table-scroll {
      overflow-x: auto;
    }
    .pagination {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 1rem;
      margin-top: 1rem;
    }
    .notice {
      padding: 0.8rem;
      background: var(--color-warning-soft);
    }
    button {
      min-height: 44px;
    }
    small {
      display: block;
    }
  `,
})
export class AdminRealUsers {
  private readonly api = inject(ADMIN_USERS_DATA);
  protected readonly auth = inject(AuthService);
  protected readonly actorId = computed(() =>
    this.auth.usingRealSession() ? this.auth.identity()?.id : DEMO_ADMIN_ACTOR,
  );
  protected readonly storageIssue = computed(() => this.api.storageIssue?.() ?? '');
  protected readonly resetting = signal(false);
  protected readonly discoveries = computed(() => {
    const id = this.selected()?.id;
    return !this.auth.usingRealSession() && id ? (this.api.discoveredNames?.(id) ?? []) : [];
  });
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  protected readonly id = computed(() => this.params().get('id'));
  protected readonly data = signal<UserPage>({ items: [], total: 0, page: 1, limit: 10 });
  protected readonly selected = signal<AdminUser | null>(null);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly editing = signal<AdminUser | 'new' | null>(null);
  protected readonly action = signal<{
    user: AdminUser;
    kind: 'delete' | 'active' | 'suspended';
  } | null>(null);
  protected readonly actionError = signal('');
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly filters = this.fb.group({ q: [''], status: [''], role: [''] });
  protected readonly form = this.fb.group({
    username: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9_]{3,40}$/)]],
    publicName: ['', [Validators.required, Validators.maxLength(100), Validators.pattern(/\S/)]],
    email: ['', [Validators.email, Validators.maxLength(254)]],
    role: ['usuario' as UserRole, Validators.required],
    status: ['active' as 'active' | 'suspended'],
  });
  private generation = 0;
  private alive = true;
  constructor() {
    effect(() => {
      const id = this.id();
      this.editing.set(null);
      this.action.set(null);
      this.resetting.set(false);
      void this.load(1, id);
    });
    inject(DestroyRef).onDestroy(() => {
      this.alive = false;
      ++this.generation;
    });
  }
  protected state(value: string) {
    return (
      (
        {
          active: 'Activa',
          pending_legal: 'Pendiente de aceptación legal',
          suspended: 'Desactivada',
          deleting: 'Eliminación pendiente',
          deleted: 'Eliminada',
        } as Record<string, string>
      )[value] ?? value
    );
  }
  protected async load(page = 1, id = this.id()) {
    const generation = ++this.generation;
    this.loading.set(true);
    this.error.set('');
    try {
      if (id) {
        const user = await this.api.get(id);
        if (generation === this.generation) this.selected.set(user);
      } else {
        let data = await this.api.list({ ...this.filters.getRawValue(), page });
        if (!data.items.length && data.total > 0 && page > 1)
          data = await this.api.list({
            ...this.filters.getRawValue(),
            page: Math.max(1, Math.ceil(data.total / data.limit)),
          });
        if (generation === this.generation) this.data.set(data);
      }
    } catch (error) {
      if (generation === this.generation) {
        this.error.set(this.message(error));
        this.selected.set(null);
      }
    } finally {
      if (generation === this.generation) this.loading.set(false);
    }
  }
  protected open(user: AdminUser | 'new') {
    this.editing.set(user);
    this.error.set('');
    this.notice.set('');
    this.form.reset(
      user === 'new'
        ? { username: '', publicName: '', email: '', role: 'usuario', status: 'active' }
        : {
            username: user.username,
            publicName: user.publicName,
            email: '',
            role: user.role,
            status: 'active',
          },
    );
    this.form.controls.email.setValidators(
      user === 'new' ? [Validators.required, Validators.email, Validators.maxLength(254)] : [],
    );
    this.form.controls.email.updateValueAndValidity();
  }
  protected async save() {
    if (this.busy() || this.form.invalid || !this.editing()) return;
    const editing = this.editing()!;
    this.busy.set(true);
    this.error.set('');
    try {
      const value = this.form.getRawValue();
      if (editing === 'new') await this.api.create(value);
      else
        await this.api.edit(editing.id, {
          username: value.username,
          publicName: value.publicName,
          role: value.role,
        });
      if (!this.alive) return;
      this.editing.set(null);
      this.notice.set(
        editing === 'new'
          ? this.auth.usingRealSession()
            ? 'Invitación enviada. La cuenta debe completar su aceptación legal.'
            : 'Usuario de prueba creado en este navegador. No se envió ningún correo.'
          : this.auth.usingRealSession()
            ? 'Usuario actualizado.'
            : 'Usuario de prueba actualizado en este navegador.',
      );
      await this.load(this.data().page);
    } catch (error) {
      if (this.alive) this.error.set(this.message(error));
    } finally {
      this.busy.set(false);
    }
  }
  protected confirm(user: AdminUser, kind: 'delete' | 'active' | 'suspended') {
    this.actionError.set('');
    this.notice.set('');
    this.action.set({ user, kind });
  }
  protected async execute() {
    const action = this.action();
    if (!action || this.busy()) return;
    this.busy.set(true);
    this.actionError.set('');
    try {
      let message = this.auth.usingRealSession()
        ? 'Estado actualizado.'
        : 'Estado del usuario de prueba actualizado en este navegador.';
      if (action.kind === 'delete') {
        const result = await this.api.remove(action.user.id);
        message = result.message;
      } else await this.api.status(action.user.id, action.kind);
      if (!this.alive) return;
      this.action.set(null);
      this.notice.set(message);
      await this.load(this.data().page);
    } catch (error) {
      if (this.alive) {
        this.actionError.set(this.message(error));
        await this.load(this.data().page);
      }
    } finally {
      this.busy.set(false);
    }
  }
  protected managed(user: AdminUser) {
    return !['deleting', 'deleted'].includes(user.status);
  }
  protected async restore() {
    if (this.auth.usingRealSession() || !this.api.reset || this.busy()) return;
    this.busy.set(true);
    this.actionError.set('');
    try {
      await this.api.reset();
      this.filters.reset({ q: '', status: '', role: '' });
      this.resetting.set(false);
      this.notice.set('Datos de prueba originales restablecidos en este navegador.');
      await this.load(1);
    } catch (error) {
      this.actionError.set(this.message(error));
    } finally {
      this.busy.set(false);
    }
  }
  private message(error: unknown) {
    return error instanceof Error ? error.message : 'No se pudo completar la operación.';
  }
}
