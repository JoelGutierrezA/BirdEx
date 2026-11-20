export function authRedirectUrl(
  configuredOrigin: string | undefined,
  browserOrigin: string,
  destination: 'confirmation' | 'recovery',
  production: boolean,
): string {
  if (production && !configuredOrigin)
    throw new Error('Falta configurar el origen público de autenticación.');
  let url: URL;
  try {
    url = new URL(configuredOrigin || browserOrigin);
  } catch {
    throw new Error('El origen de autenticación no es válido.');
  }
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  if (!configuredOrigin && !local)
    throw new Error('Configura explícitamente el origen de autenticación para este dominio.');
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== '/' ||
    url.hostname.includes('*') ||
    (url.protocol !== 'https:' && !(local && !production && url.protocol === 'http:')) ||
    (production && local) ||
    url.origin !== browserOrigin
  ) {
    throw new Error('Este origen no está autorizado para iniciar el flujo de autenticación.');
  }
  return `${url.origin}/${destination === 'confirmation' ? 'auth/callback' : 'restablecer-contrasena'}`;
}
