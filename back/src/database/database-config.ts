import type { DataSourceOptions } from 'typeorm';
import { readFileSync } from 'node:fs';
import { X509Certificate } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SafeStartupError,
  type StartupCode,
} from '../config/startup-errors.js';

type PostgresConnectionOptions = Extract<
  DataSourceOptions,
  { type: 'postgres' }
>;

export interface DatabaseConfig {
  readonly url: string | undefined;
  readonly poolMax: number;
  readonly ca?: string;
}

export class DatabaseConfigurationError extends SafeStartupError {
  constructor(message: string, code: StartupCode = 'DB_CONFIG_INVALID') {
    super(code, message);
    this.name = 'DatabaseConfigurationError';
  }
}

/** Nunca adjunta el valor recibido ni la excepción del parser. */
export function readDatabaseConfig(
  env: NodeJS.ProcessEnv = process.env,
): DatabaseConfig {
  const required = env.DB_REQUIRED ?? 'false';
  if (!['true', 'false'].includes(required)) {
    throw new DatabaseConfigurationError('DB_REQUIRED debe ser true o false.');
  }
  if (
    (env.DB_SSL ?? 'true') !== 'true' ||
    env.NODE_TLS_REJECT_UNAUTHORIZED === '0'
  ) {
    throw new DatabaseConfigurationError(
      'PostgreSQL requiere TLS con verificación de certificado.',
      'DB_TLS_REQUIRED',
    );
  }
  const pool = env.DB_POOL_MAX ?? '3';
  if (!/^\d+$/.test(pool) || Number(pool) < 1 || Number(pool) > 10) {
    throw new DatabaseConfigurationError(
      'DB_POOL_MAX debe ser un entero entre 1 y 10.',
    );
  }
  const value = env.DATABASE_URL?.trim();
  if (!value) {
    if (required === 'true')
      throw new DatabaseConfigurationError(
        'DATABASE_URL es obligatoria.',
        'DB_URL_REQUIRED',
      );
    return { url: undefined, poolMax: Number(pool) };
  }
  try {
    const url = new URL(value);
    // Sin query: sslmode/sslcert podrían reemplazar la política TLS del driver.
    if (
      !['postgres:', 'postgresql:'].includes(url.protocol) ||
      !url.hostname.endsWith('.pooler.supabase.com') ||
      url.hostname.includes('*') ||
      url.port !== '5432' ||
      !url.username ||
      !url.password ||
      !/^\/[^/]+$/.test(url.pathname) ||
      url.search ||
      url.hash ||
      /\s/.test(value)
    ) {
      throw new Error();
    }
    decodeURIComponent(url.username);
    decodeURIComponent(url.password);
  } catch {
    throw new DatabaseConfigurationError(
      'DATABASE_URL debe ser una conexión PostgreSQL Supavisor Session Mode, puerto 5432, sin query ni fragmento.',
      'DB_URL_INVALID',
    );
  }
  let ca: string | undefined;
  if (env.DB_SSL_CA_FILE?.trim()) {
    try {
      const path = resolve(
        fileURLToPath(new URL('../../', import.meta.url)),
        env.DB_SSL_CA_FILE.trim(),
      );
      ca = readFileSync(path, 'utf8');
    } catch (error) {
      const code =
        (error as NodeJS.ErrnoException).code === 'ENOENT'
          ? 'DB_CA_FILE_NOT_FOUND'
          : 'DB_CA_FILE_UNREADABLE';
      throw new DatabaseConfigurationError(
        'DB_SSL_CA_FILE debe indicar un certificado CA PEM válido y legible.',
        code,
      );
    }
    try {
      if (ca.includes('PRIVATE KEY') || !new X509Certificate(ca).ca)
        throw new Error();
    } catch {
      throw new DatabaseConfigurationError(
        'DB_SSL_CA_FILE debe indicar un certificado CA PEM válido y legible.',
        'DB_CA_INVALID',
      );
    }
  }
  return { url: value, poolMax: Number(pool), ...(ca ? { ca } : {}) };
}

/** Única fuente de opciones para Nest y db:check; ninguna escritura de esquema. */
export function postgresOptions(
  config: DatabaseConfig,
): PostgresConnectionOptions {
  return {
    type: 'postgres',
    ...(config.url ? { url: config.url } : {}),
    entities: [],
    migrations: [],
    synchronize: false,
    migrationsRun: false,
    dropSchema: false,
    installExtensions: false,
    logging: false,
    ssl: { rejectUnauthorized: true, ...(config.ca ? { ca: config.ca } : {}) },
    connectTimeoutMS: 10_000,
    poolSize: config.poolMax,
    extra: {
      // PostGIS lives in extensions; pg_catalog remains first for safe resolution.
      options: '-c search_path=pg_catalog,extensions',
      max: config.poolMax,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 10_000,
      query_timeout: 5_000,
      statement_timeout: 5_000,
    },
  };
}
