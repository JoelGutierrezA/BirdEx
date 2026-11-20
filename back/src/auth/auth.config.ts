import { ServiceUnavailableException } from '@nestjs/common';

export function authConfiguration(env: NodeJS.ProcessEnv = process.env) {
  try {
    const url = new URL(env.SUPABASE_URL ?? '');
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname !== '/' ||
      !url.hostname.endsWith('.supabase.co')
    )
      throw Error();
    const key = env.SUPABASE_PUBLISHABLE_KEY ?? '';
    if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) throw Error();
    return {
      url: url.origin,
      key,
      issuer: `${url.origin}/auth/v1`,
      audience: 'authenticated',
    };
  } catch {
    throw new ServiceUnavailableException('Supabase Auth no está configurado.');
  }
}
