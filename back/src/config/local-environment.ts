import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';

/** Node 24 conserva variables del proceso y no modifica el archivo local. */
export function loadLocalEnvironment(): void {
  try {
    loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
    throw new Error('No se pudo leer la configuración local del backend.');
  }
}
