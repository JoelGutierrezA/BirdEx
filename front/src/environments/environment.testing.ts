// Tests never connect to the configured Supabase project.
export const environment = {
  production: false,
  mode: 'demo',
  apiBaseUrl: 'http://localhost:3000/api',
  supabaseUrl: '',
  supabasePublishableKey: '',
  adminDemoEnabled: true,
} as const;
