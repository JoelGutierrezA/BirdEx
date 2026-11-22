import { publicConfig } from './public-config.generated';

/** Los accesos demo solo habilitan datos y operaciones locales. */
export const environment = {
  ...publicConfig,
  production: true,
  adminDemoEnabled: publicConfig.demoAccessEnabled,
} as const;
