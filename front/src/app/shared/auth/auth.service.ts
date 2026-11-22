import { DOCUMENT } from '@angular/common';
import {
  Injectable,
  InjectionToken,
  computed,
  effect,
  inject,
  signal,
  DestroyRef,
} from '@angular/core';
import { Router } from '@angular/router';
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { APP_ENVIRONMENT } from '../config/app-environment';
import { authRedirectUrl } from './auth-redirects';
import { realAuthAllowed } from '../session/demo-access';
import { DemoSessionService } from '../session/demo-session.service';

export interface Identity {
  id: string;
  username: string;
  role: 'usuario' | 'administrador';
  status: 'active';
  permissions: string[];
  profile: {
    publicName: string;
    bio: string | null;
    visibility: 'private' | 'public';
    countryCode: string | null;
    adminAreaId: string | null;
    avatarAssetId: string | null;
  };
  preferences: {
    defaultAdminAreaId: string | null;
    defaultSightingVisibility: 'private' | 'public';
    defaultLocationMode: 'hidden' | 'approximate';
  };
}
export interface RegistrationPolicy {
  registrationEnabled: boolean;
  reason: string | null;
  documents: { id: string; kind: 'terms' | 'privacy'; version: string; hash: string }[];
}
export const SUPABASE_CLIENT = new InjectionToken<SupabaseClient | null>('SupabaseAuthClient', {
  providedIn: 'root',
  factory: () => {
    const env = inject(APP_ENVIRONMENT);
    if (
      !realAuthAllowed(env) ||
      !env.supabaseUrl ||
      !/^sb_publishable_/.test(env.supabasePublishableKey)
    )
      return null;
    return createClient(env.supabaseUrl, env.supabasePublishableKey, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  },
});

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly env = inject(APP_ENVIRONMENT);
  private readonly client = inject(SUPABASE_CLIENT);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly destroy = inject(DestroyRef);
  private readonly demo = inject(DemoSessionService);
  private token: string | null = null;
  private epoch = 0;
  private authEventVersion = 0;
  private flight?: Promise<void>;
  private expires?: ReturnType<typeof setTimeout>;
  readonly real = realAuthAllowed(this.env);
  readonly usingRealSession = computed(() => this.real && !this.demo.isActive());
  readonly identity = signal<Identity | null>(null);
  readonly loading = signal(this.real);
  readonly error = signal('');
  readonly recovery = signal(false);
  readonly hasSession = signal(false);
  readonly isActive = computed(
    () => this.usingRealSession() && !!this.identity() && !this.loading() && !this.recovery(),
  );
  readonly isAdmin = computed(() => this.isActive() && this.identity()?.role === 'administrador');
  readonly storageAvailable = signal(true);
  readonly ready: Promise<void>;
  constructor() {
    // A confirmation/recovery link explicitly selects the real Auth flow.
    if (
      this.real &&
      /^\/(auth\/callback|restablecer-contrasena)\/?$/.test(this.document.location.pathname)
    )
      this.demo.end();
    effect(() => {
      if (this.demo.isActive()) this.clear();
    });
    if (!this.real || !this.client) {
      this.loading.set(false);
      this.ready = Promise.resolve();
      return;
    }
    // Never await a Supabase API from inside its auth-state callback.
    const subscription = this.client.auth.onAuthStateChange((event, session) => {
      if (this.demo.isActive()) return;
      if (event === 'INITIAL_SESSION') return;
      const version = ++this.authEventVersion;
      if (event === 'PASSWORD_RECOVERY') this.recovery.set(true);
      if (event === 'SIGNED_OUT') {
        this.clear();
        if (/^\/(home|perfil|admin)(?:[/?#]|$)/.test(this.router.url))
          void this.router.navigateByUrl('/login');
        return;
      }
      setTimeout(() => {
        if (version === this.authEventVersion) void this.synchronize(session);
      }, 0);
    });
    this.destroy.onDestroy(() => {
      subscription.data.subscription.unsubscribe();
      if (this.expires) clearTimeout(this.expires);
    });
    this.ready = this.demo.isActive()
      ? Promise.resolve().then(() => this.clear())
      : this.client.auth
          .getSession()
          .then(async ({ data, error }) => {
            if (this.authEventVersion !== 0) return;
            if (error) throw error;
            await this.synchronize(data.session);
          })
          .catch(() => {
            if (this.authEventVersion !== 0) return;
            this.clear();
            this.error.set('No se pudo recuperar la sesión. Inicia sesión nuevamente.');
          });
  }
  private sdk() {
    if (!this.real || !this.client || this.demo.isActive())
      throw new Error('Supabase Auth no está configurado para este modo.');
    return this.client;
  }
  private clear() {
    ++this.epoch;
    ++this.authEventVersion;
    this.token = null;
    this.identity.set(null);
    this.loading.set(false);
    this.recovery.set(false);
    this.hasSession.set(false);
    if (this.expires) clearTimeout(this.expires);
  }
  async api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    return this.request<T>(`auth/${path}`, method, body);
  }
  async adminUsersApi<T>(path = '', method = 'GET', body?: unknown): Promise<T> {
    await this.ensureReady();
    if (!this.real || !this.isAdmin())
      throw new Error('Se requiere una cuenta administradora real.');
    if (!/^(?:\?[A-Za-z0-9_%=&+.-]*|\/[0-9a-f-]{36}(?:\/status)?)?$/.test(path))
      throw new Error('Ruta administrativa inválida.');
    return this.request<T>(`admin/users${path}`, method, body);
  }
  async adminCatalogApi<T>(path = '', method = 'GET', body?: unknown): Promise<T> {
    await this.ensureReady();
    if (!this.usingRealSession() || !this.isAdmin())
      throw new Error('Se requiere una cuenta administradora real.');
    if (!/^(?:\?[A-Za-z0-9_%=&+.-]*|\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/status)?)?$/.test(path))
      throw new Error('Ruta editorial inválida.');
    return this.request<T>(`admin/species${path}`, method, body);
  }
  private async request<T>(path: string, method: string, body?: unknown): Promise<T> {
    if (
      !this.real ||
      (this.demo.isActive() && !/^auth\/(registration-policy|legal\/(terms|privacy))$/.test(path))
    )
      throw new Error('El modo demostración no utiliza las operaciones de cuentas reales.');
    const response = await fetch(`${this.env.apiBaseUrl.replace(/\/$/, '')}/${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      let message = 'No se pudo completar la solicitud.';
      try {
        const value = (await response.json()) as { message?: unknown };
        if (typeof value.message === 'string') message = value.message;
      } catch {
        /* no raw server body */
      }
      throw new Error(message);
    }
    return response.json() as Promise<T>;
  }
  synchronize(session: Session | null): Promise<void> {
    if (!this.real) {
      this.clear();
      return Promise.resolve();
    }
    if (session && this.token === session.access_token && this.flight) return this.flight;
    const task = this.loadSession(session);
    this.flight = task;
    void task.finally(() => {
      if (this.flight === task) this.flight = undefined;
    });
    return task;
  }
  private async loadSession(session: Session | null): Promise<void> {
    if (!session || this.demo.isActive()) {
      this.clear();
      return;
    }
    if (this.token === session.access_token && this.identity()) return;
    const epoch = ++this.epoch;
    this.error.set('');
    this.token = session.access_token;
    this.hasSession.set(true);
    this.identity.set(null);
    this.loading.set(true);
    if (this.expires) clearTimeout(this.expires);
    this.expires = setTimeout(
      () => {
        this.clear();
        this.error.set('La sesión expiró. Inicia sesión nuevamente.');
        void this.router.navigateByUrl('/login');
      },
      Math.max(0, Math.min(2147483647, (session.expires_at ?? 0) * 1000 - Date.now())),
    );
    try {
      if (!this.recovery()) {
        const identity = await this.api<Identity>('bootstrap', 'POST', {});
        if (epoch === this.epoch && !this.demo.isActive()) this.identity.set(identity);
      }
    } catch (error) {
      if (epoch === this.epoch)
        this.error.set(
          error instanceof Error ? error.message : 'No se pudo verificar la identidad.',
        );
    } finally {
      if (epoch === this.epoch) this.loading.set(false);
    }
  }
  async ensureReady() {
    await this.ready;
    while (this.loading()) await new Promise((resolve) => setTimeout(resolve, 20));
  }
  async restoreCallbackSession() {
    await this.ready;
    this.demo.end();
    const { data, error } = await this.sdk().auth.getSession();
    if (error) throw new Error('No se pudo verificar el enlace de confirmación.');
    await this.synchronize(data.session);
  }
  policy() {
    return this.api<RegistrationPolicy>('registration-policy');
  }
  async register(
    input: { username: string; email: string; password: string; terms: boolean; privacy: boolean },
    presented?: RegistrationPolicy,
  ) {
    if (
      !/^[A-Za-z0-9_]{3,40}$/.test(input.username) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim()) ||
      input.password.length < 8 ||
      input.password.length > 128 ||
      !input.terms ||
      !input.privacy
    )
      throw new Error('Revisa los campos y las confirmaciones legales.');
    const policy = await this.policy();
    if (!policy.registrationEnabled)
      throw new Error(policy.reason ?? 'Registro pendiente de documentos definitivos.');
    this.checkPresentedVersions(policy, presented);
    await this.ready;
    this.demo.end();
    const confirmation = (kind: 'terms' | 'privacy') => {
      const doc = policy.documents.find((d) => d.kind === kind);
      if (!doc) throw new Error('Falta una versión legal definitiva.');
      return { id: doc.id, hash: doc.hash, accepted: true };
    };
    const { data, error } = await this.sdk().auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        emailRedirectTo: authRedirectUrl(
          this.env.authRedirectOrigin,
          this.document.location.origin,
          'confirmation',
          this.env.production,
        ),
        data: {
          birdex_registration: {
            username: input.username,
            terms: confirmation('terms'),
            privacy: confirmation('privacy'),
          },
        },
      },
    });
    if (error)
      throw new Error(
        ['user_already_exists', 'email_exists'].includes(error.code ?? '')
          ? 'Ya existe una cuenta con ese correo. Inicia sesión o recupera tu contraseña.'
          : error.code === 'weak_password'
            ? 'La contraseña no cumple las reglas de seguridad del servicio.'
            : 'No se pudo procesar el registro. Inténtalo nuevamente más tarde.',
      );
    if (!data.user?.id || data.user.identities?.length === 0)
      throw new Error(
        'No se pudo crear una cuenta con ese correo. Inicia sesión o recupera tu contraseña.',
      );
    if (data.session) {
      await this.end();
      throw new Error(
        'El servicio debe exigir confirmación de correo antes de habilitar el registro.',
      );
    }
  }
  async signIn(email: string, password: string) {
    await this.ready;
    this.demo.end();
    this.error.set('');
    const { data, error } = await this.sdk().auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error)
      throw new Error(
        error.code === 'email_not_confirmed'
          ? 'Confirma tu correo antes de ingresar.'
          : 'No se pudo iniciar sesión. Revisa tus credenciales e inténtalo nuevamente.',
      );
    await this.synchronize(data.session);
    if (!this.isActive())
      throw new Error(this.error() || 'Completa el registro antes de continuar.');
  }
  async end() {
    let failure = '';
    try {
      if (this.token) await this.api('logout', 'POST', {});
    } catch {
      failure = 'No se pudo confirmar el cierre remoto. Inténtalo nuevamente cuando haya conexión.';
    }
    try {
      const { error } = await this.sdk().auth.signOut({ scope: 'local' });
      if (error) failure = 'No se pudo confirmar el cierre remoto.';
    } catch {
      failure = 'No se pudo confirmar el cierre remoto.';
    } finally {
      this.clear();
      if (failure) this.error.set(failure);
    }
  }
  async recover(email: string) {
    await this.ready;
    this.demo.end();
    const { error } = await this.sdk().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: authRedirectUrl(
        this.env.authRedirectOrigin,
        this.document.location.origin,
        'recovery',
        this.env.production,
      ),
    });
    if (error && !['user_not_found', 'email_not_found'].includes(error.code ?? ''))
      throw new Error('No se pudo procesar la recuperación. Inténtalo nuevamente más tarde.');
    // Unknown accounts stay neutral. SMTP, rate-limit and service errors never imply delivery.
  }
  async resetPassword(password: string) {
    await this.ensureReady();
    if (!this.recovery() || !this.token || password.length < 8)
      throw new Error(
        'Abre un enlace de recuperación válido y usa una contraseña de al menos 8 caracteres.',
      );
    const { error } = await this.sdk().auth.updateUser({ password });
    if (error)
      throw new Error(
        'No se pudo actualizar la contraseña. Revisa sus requisitos o solicita otro enlace.',
      );
    await this.end();
  }
  async saveProfile(value: {
    publicName: string;
    bio: string | null;
    visibility: 'private' | 'public';
  }) {
    const id = this.identity()?.id;
    const identity = await this.api<Identity>('profile', 'PATCH', value);
    if (id && this.identity()?.id === id) this.identity.set(identity);
  }
  private checkPresentedVersions(current: RegistrationPolicy, presented?: RegistrationPolicy) {
    if (
      !presented ||
      current.documents.length !== presented.documents.length ||
      current.documents.some(
        (d) => !presented.documents.some((p) => p.id === d.id && p.hash === d.hash),
      )
    )
      throw new Error(
        'Los documentos legales cambiaron. Vuelve a leer y confirmar las versiones vigentes.',
      );
  }
  async completeRegistration(
    username: string,
    terms: boolean,
    privacy: boolean,
    presented?: RegistrationPolicy,
    password?: string,
  ) {
    if (password && (password.length < 8 || password.length > 128))
      throw new Error('La contraseña debe tener entre 8 y 128 caracteres.');
    if (!/^[A-Za-z0-9_]{3,40}$/.test(username) || !terms || !privacy)
      throw new Error('Completa el nombre y ambas confirmaciones.');
    const policy = await this.policy();
    if (!policy.registrationEnabled) throw new Error(policy.reason ?? 'Registro no disponible.');
    this.checkPresentedVersions(policy, presented);
    const confirmation = (kind: 'terms' | 'privacy') => {
      const doc = policy.documents.find((d) => d.kind === kind);
      if (!doc) throw new Error('Documento no disponible.');
      return { id: doc.id, hash: doc.hash, accepted: true };
    };
    const { error } = await this.sdk().auth.updateUser({
      ...(password ? { password } : {}),
      data: {
        birdex_registration: {
          username,
          terms: confirmation('terms'),
          privacy: confirmation('privacy'),
        },
      },
    });
    if (error) throw new Error('No se pudo completar el registro.');
    const { data } = await this.sdk().auth.getSession();
    await this.synchronize(data.session);
    if (!this.isActive()) throw new Error(this.error() || 'No se pudo habilitar la cuenta.');
  }
}
