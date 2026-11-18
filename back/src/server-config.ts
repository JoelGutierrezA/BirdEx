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
    throw new Error('NODE_ENV debe ser development, test o production.');
  }
  const rawPort = env.PORT ?? '3000';
  if (
    !/^\d+$/.test(rawPort) ||
    Number(rawPort) < 1 ||
    Number(rawPort) > 65535
  ) {
    throw new Error('PORT debe ser un entero entre 1 y 65535.');
  }
  const configured = env.CORS_ORIGINS;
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
    throw new Error('CORS_ORIGINS es obligatorio en producción.');
  }
  for (const origin of origins) {
    let url: URL;
    try {
      url = new URL(origin);
    } catch {
      throw new Error(
        'CORS_ORIGINS debe contener orígenes HTTP(S) exactos separados por coma.',
      );
    }
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.hostname.includes('*') ||
      origin !== url.origin ||
      (nodeEnv === 'production' && url.protocol !== 'https:')
    ) {
      throw new Error(
        'CORS_ORIGINS no admite comodines, credenciales, rutas ni HTTP productivo.',
      );
    }
  }
  return { port: Number(rawPort), corsOrigins: [...new Set(origins)] };
}
