// Generates exact Dashboard values, never wildcard redirects or invented domains.
import { pathToFileURL } from 'node:url';
export function redirectConfiguration(origins) {
  if (!origins.length) throw new Error('Indica al menos un origen real con --origin.');
  const unique = [
    ...new Set(
      origins.map((value) => {
        const u = new URL(value);
        const local = ['localhost', '127.0.0.1'].includes(u.hostname);
        if (
          u.username ||
          u.password ||
          u.search ||
          u.hash ||
          u.pathname !== '/' ||
          u.hostname.includes('*') ||
          !(u.protocol === 'https:' || (local && u.protocol === 'http:'))
        )
          throw new Error('Cada origen debe ser exacto y sin rutas; HTTP solo en localhost.');
        return u.origin;
      }),
    ),
  ];
  return {
    origins: unique,
    redirectUrls: unique.flatMap((origin) => [
      `${origin}/auth/callback`,
      `${origin}/restablecer-contrasena`,
    ]),
    corsOrigins: unique.join(','),
  };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2),
      origins = [];
    for (let i = 0; i < args.length; i += 2) {
      if (args[i] !== '--origin' || !args[i + 1])
        throw new Error('Uso: node scripts/auth-redirects.mjs --origin URL [--origin URL]');
      origins.push(args[i + 1]);
    }
    console.log(JSON.stringify(redirectConfiguration(origins), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
