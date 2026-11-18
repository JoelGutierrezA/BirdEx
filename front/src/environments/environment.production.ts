import { publicConfig } from './public-config.generated';

/** El administrador demo nunca se habilita desde variables de despliegue. */
export const environment = {
  ...publicConfig,
  production: true,
  adminDemoEnabled: false,
} as const;
