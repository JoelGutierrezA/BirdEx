import { authConfiguration } from './auth.config.js';

/** Operator attestations stay on the server. Public provider settings are checked read-only. */
export async function registrationBlockers(): Promise<string[]> {
  const blockers: string[] = [];
  if (process.env.AUTH_REGISTRATION_ENABLED !== 'true')
    blockers.push(
      'Configurar AUTH_REGISTRATION_ENABLED=true en NestJS tras aprobar la apertura del registro.',
    );
  if (process.env.AUTH_SMTP_VERIFIED !== 'true')
    blockers.push(
      'Configurar SMTP, remitente y dominio en Supabase, verificar la entrega y establecer AUTH_SMTP_VERIFIED=true en NestJS.',
    );
  try {
    const origin = new URL(process.env.AUTH_REDIRECT_ORIGIN ?? '');
    if (
      origin.origin !== process.env.AUTH_REDIRECT_ORIGIN ||
      (origin.protocol !== 'https:' &&
        !(
          origin.protocol === 'http:' &&
          ['localhost', '127.0.0.1'].includes(origin.hostname)
        ))
    )
      throw Error();
  } catch {
    blockers.push(
      'Configurar AUTH_REDIRECT_ORIGIN en NestJS y autorizar /auth/callback y /restablecer-contrasena bajo ese origen en Supabase.',
    );
  }
  let config: ReturnType<typeof authConfiguration>;
  try {
    config = authConfiguration();
  } catch {
    blockers.push(
      'Configurar SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY en NestJS.',
    );
    return blockers;
  }
  if (blockers.length) return blockers;
  try {
    const response = await fetch(`${config.issuer}/settings`, {
      headers: { apikey: config.key },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw Error();
    const settings = (await response.json()) as {
      external?: { email?: boolean };
      disable_signup?: boolean;
      mailer_autoconfirm?: boolean;
    };
    if (settings.external?.email !== true)
      blockers.push('Habilitar el proveedor de correo de Supabase Auth.');
    if (settings.disable_signup !== false)
      blockers.push('Habilitar las altas públicas en Supabase Auth.');
    if (settings.mailer_autoconfirm !== false)
      blockers.push(
        'Activar la confirmación obligatoria de correo en Supabase Auth.',
      );
  } catch {
    blockers.push(
      'No se pudo verificar la configuración de Supabase Auth. El registro permanece bloqueado.',
    );
  }
  return blockers;
}
