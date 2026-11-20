import { publicConfig } from './public-config.generated';
export const environment = {
  ...publicConfig,
  production: false,
  apiBaseUrl: publicConfig.apiBaseUrl || 'http://localhost:3000/api',
  adminDemoEnabled: (publicConfig.mode as string) === 'demo',
} as const;
