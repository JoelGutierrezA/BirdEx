import { SafeStartupError } from './config/startup-errors.js';
export interface ServerConfig {
  readonly port: number;
  readonly corsOrigins: string[];
}

const LOCAL_ORIGINS = ['http://localhost:4200', 'http://127.0.0.1:4200'];

/** Valida solo configuración utilizada hoy; no conecta dependencias futuras. */
export function readServerConfig(
  env: NodeJS.ProcessEnv = process.env,
): ServerConfig {
  const nodeEnv = env.NODE_ENV ?? 'development';
  if (!['development', 'test', 'production'].includes(nodeEnv)) {
    throw new SafeStartupError('NODE_ENV_INVALID');
  }
  const rawPort = env.PORT ?? '3000';
  if (
    !/^\d+$/.test(rawPort) ||
    Number(rawPort) < 1 ||
    Number(rawPort) > 65535
  ) {
    throw new SafeStartupError('PORT_INVALID');
  }
  const configured = env.CORS_ORIGINS;
  // Explicit deny-all is useful while Render is provisioned before the frontend URL exists.
  if (configured?.trim() === 'none')
    return { port: Number(rawPort), corsOrigins: [] };
  const origins =
    configured === undefined
      ? nodeEnv === 'production'
        ? []
        : LOCAL_ORIGINS
      : configured
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean);
  if (nodeEnv === 'production' && !origins.length) {
    throw new SafeStartupError('CORS_REQUIRED');
  }
  for (const origin of origins) {
    let url: URL;
    try {
      url = new URL(origin);
    } catch {
      throw new SafeStartupError('CORS_INVALID');
    }
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.hostname.includes('*') ||
      origin !== url.origin ||
      (nodeEnv === 'production' && url.protocol !== 'https:')
    ) {
      throw new SafeStartupError('CORS_INVALID');
    }
  }
  return { port: Number(rawPort), corsOrigins: [...new Set(origins)] };
}
