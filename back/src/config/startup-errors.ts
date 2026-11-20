/** Only fixed messages/codes reach startup logs; never native message/stack/cause. */
const MESSAGES = {
  LOCAL_ENV_READ: 'No se pudo leer el archivo .env del backend.',
  NODE_ENV_INVALID: 'NODE_ENV debe ser development, test o production.',
  PORT_INVALID: 'PORT debe ser un entero entre 1 y 65535.',
  CORS_REQUIRED:
    'Falta CORS_ORIGINS en produccion. Usa un origen HTTPS exacto o none para denegar CORS.',
  CORS_INVALID:
    'CORS_ORIGINS invalido: usa origenes exactos sin rutas, credenciales o comodines; HTTPS en produccion.',
  DB_CONFIG_INVALID:
    'Configuracion PostgreSQL invalida; revisar DATABASE_URL, DB_REQUIRED y DB_POOL_MAX.',
  DB_URL_REQUIRED: 'Falta DATABASE_URL y DB_REQUIRED=true.',
  DB_URL_INVALID:
    'DATABASE_URL debe usar Supavisor Session Mode, puerto 5432, sin parametros SSL ni fragmentos.',
  DB_TLS_REQUIRED:
    'TLS verificado es obligatorio. DB_SSL debe ser true; no desactivar validaciones de Node.',
  DB_CA_FILE_NOT_FOUND:
    'DB_SSL_CA_FILE apunta a un archivo inexistente. En Render monta la CA oficial como Secret File.',
  DB_CA_FILE_UNREADABLE:
    'No se pudo leer DB_SSL_CA_FILE. Revisa el Secret File y sus permisos.',
  DB_CA_INVALID: 'DB_SSL_CA_FILE no contiene una CA PEM valida.',
  DB_TLS_UNTRUSTED:
    'La cadena TLS no es confiable. Configura la CA oficial de Supabase mediante DB_SSL_CA_FILE.',
  DB_TLS_HOSTNAME:
    'El nombre del servidor no coincide con el certificado TLS; revisar el host de DATABASE_URL.',
  DB_TLS_EXPIRED: 'El certificado TLS esta vencido o aun no es valido.',
  DB_DNS: 'No se pudo resolver el host de PostgreSQL.',
  DB_TIMEOUT: 'La conexion a PostgreSQL excedio el tiempo de espera.',
  DB_REFUSED: 'PostgreSQL rechazo la conexion de red o no esta accesible.',
  DB_AUTH:
    'PostgreSQL rechazo la autenticacion. Revisa las credenciales birdex_runtime y el proyecto.',
  DB_MISSING: 'La base de datos configurada no existe.',
  DB_CAPACITY: 'PostgreSQL no dispone de conexiones libres.',
  DB_PERMISSION: 'PostgreSQL rechazo una operacion por permisos.',
  DB_RUNTIME_IDENTITY:
    'DATABASE_URL de produccion debe utilizar birdex_runtime, no postgres ni birdex_migrator.',
  DB_ROLE_SECURITY:
    'El rol runtime no supera las comprobaciones de identidad o permisos efectivos.',
  DB_CONNECTION_FAILED:
    'Fallo no clasificado al inicializar PostgreSQL; no se imprime el error nativo para proteger credenciales.',
  DB_CLEANUP_FAILED: 'No se pudo cerrar la conexion PostgreSQL.',
  LISTEN_IN_USE: 'El puerto HTTP ya esta ocupado.',
  LISTEN_PERMISSION: 'No hay permiso para escuchar en el puerto HTTP.',
  NEST_DEPENDENCY: 'NestJS no pudo resolver una dependencia de sus modulos.',
  STARTUP_FAILED:
    'Fallo de arranque no clasificado. Revisar la etapa indicada; el error nativo no se imprime.',
} as const;
export type StartupCode = keyof typeof MESSAGES;
export type StartupStage =
  | 'environment'
  | 'server-config'
  | 'nest-initialization'
  | 'http-configuration'
  | 'listen';

export class SafeStartupError extends Error {
  constructor(
    readonly startupCode: StartupCode,
    message: string = MESSAGES[startupCode],
  ) {
    super(message);
    this.name = 'SafeStartupError';
  }
}

export function postgresFailure(
  error: unknown,
  fallback: StartupCode = 'DB_CONNECTION_FAILED',
): SafeStartupError {
  const CODES: Record<string, StartupCode> = {
    SELF_SIGNED_CERT_IN_CHAIN: 'DB_TLS_UNTRUSTED',
    DEPTH_ZERO_SELF_SIGNED_CERT: 'DB_TLS_UNTRUSTED',
    UNABLE_TO_VERIFY_LEAF_SIGNATURE: 'DB_TLS_UNTRUSTED',
    UNABLE_TO_GET_ISSUER_CERT_LOCALLY: 'DB_TLS_UNTRUSTED',
    ERR_TLS_CERT_ALTNAME_INVALID: 'DB_TLS_HOSTNAME',
    CERT_HAS_EXPIRED: 'DB_TLS_EXPIRED',
    CERT_NOT_YET_VALID: 'DB_TLS_EXPIRED',
    ENOTFOUND: 'DB_DNS',
    EAI_AGAIN: 'DB_DNS',
    ETIMEDOUT: 'DB_TIMEOUT',
    ECONNREFUSED: 'DB_REFUSED',
    ENETUNREACH: 'DB_REFUSED',
    '28P01': 'DB_AUTH',
    '28000': 'DB_AUTH',
    '3D000': 'DB_MISSING',
    '53300': 'DB_CAPACITY',
    '42501': 'DB_PERMISSION',
  };
  if (error instanceof SafeStartupError) return error;
  const value = error as {
    code?: unknown;
    driverError?: { code?: unknown };
  } | null;
  const code = value?.code ?? value?.driverError?.code;
  return new SafeStartupError(
    typeof code === 'string' && Object.hasOwn(CODES, code)
      ? CODES[code]
      : fallback,
    'PostgreSQL connection: FAILED (TLS or connectivity).',
  );
}

export function startupDiagnostic(error: unknown, stage: StartupStage) {
  let code: StartupCode = 'STARTUP_FAILED';
  if (
    error instanceof SafeStartupError &&
    Object.hasOwn(MESSAGES, error.startupCode)
  )
    code = error.startupCode;
  else {
    const native = error as { code?: unknown; name?: unknown } | null;
    if (stage === 'listen' && native?.code === 'EADDRINUSE')
      code = 'LISTEN_IN_USE';
    else if (stage === 'listen' && native?.code === 'EACCES')
      code = 'LISTEN_PERMISSION';
    else if (native?.name === 'UnknownDependenciesException')
      code = 'NEST_DEPENDENCY';
  }
  return { event: 'startup.failed', stage, code, message: MESSAGES[code] };
}
