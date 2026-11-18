/** Configuración pública local; no contiene credenciales de servidor. */
export const environment = {
  production: false,
  mode: 'demo',
  apiBaseUrl: 'http://localhost:3000/api',
  supabaseUrl: '',
  supabasePublishableKey: '',
  adminDemoEnabled: true,
} as const;
