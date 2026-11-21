import { randomBytes, randomUUID } from 'node:crypto';
import {
  readFileSync,
  writeFileSync,
  renameSync,
  rmSync,
  lstatSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export function prepareLocalEnv(content) {
  const pattern =
    /^[ \t]*(?:export[ \t]+)?ADMIN_DATABASE_SIGNING_KEY[ \t]*=.*$/gm;
  const entries = content.match(pattern) ?? [];
  if (entries.length > 1)
    throw Error(
      'Duplicate signing-key entries; resolve locally without printing values.',
    );
  if (entries.length) {
    const raw = entries[0].slice(entries[0].indexOf('=') + 1).trim();
    if (raw) {
      // Node accepts quoted env values, but this helper never evaluates shell syntax.
      const value = raw.match(
        /^(?:"([a-f0-9]{64})"|'([a-f0-9]{64})'|([a-f0-9]{64}))(?:\s*#.*)?$/i,
      );
      if (!value)
        throw Error(
          'Existing signing key requires local review; it was not replaced.',
        );
      return { content, changed: false };
    }
  }
  const line = `ADMIN_DATABASE_SIGNING_KEY=${randomBytes(32).toString('hex')}`;
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  return {
    content: entries.length
      ? content.replace(pattern, line)
      : content + (content.endsWith('\n') ? '' : eol) + line + eol,
    changed: true,
  };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  let temporary;
  try {
    if (process.argv.slice(2).join(' ') !== '--write-local-env')
      throw Error('Explicit local write required.');
    const root = fileURLToPath(new URL('../../', import.meta.url));
    const path = fileURLToPath(new URL('../../.env', import.meta.url));
    if (!lstatSync(path).isFile() || lstatSync(path).isSymbolicLink())
      throw Error('Expected regular local env file.');
    const git = (args) =>
      spawnSync('git', args, { cwd: root, stdio: 'ignore' }).status;
    if (
      git(['check-ignore', '-q', '--', '.env']) !== 0 ||
      git(['ls-files', '--error-unmatch', '--', '.env']) !== 1
    )
      throw Error('Local env must be ignored and untracked.');
    const prepared = prepareLocalEnv(readFileSync(path, 'utf8'));
    if (prepared.changed) {
      const filename = `.env.admin-key-${randomUUID()}.tmp`;
      if (git(['check-ignore', '-q', '--', filename]) !== 0)
        throw Error('Temporary env must be ignored.');
      temporary = fileURLToPath(new URL(`../../${filename}`, import.meta.url));
      writeFileSync(temporary, prepared.content, { flag: 'wx', mode: 0o600 });
      renameSync(temporary, path);
      temporary = undefined;
    }
    console.log(
      prepared.changed
        ? 'Local signing key generated and saved in back/.env. Value omitted.'
        : 'Existing local signing key retained. Value omitted.',
    );
  } catch {
    console.error(
      'Local key preparation stopped. Check ignored/untracked env, duplicate entries and key format locally. No value printed.',
    );
    process.exitCode = 1;
  } finally {
    if (temporary)
      try {
        rmSync(temporary, { force: true });
      } catch {
        console.error('Private temporary-file cleanup requires local review.');
        process.exitCode = 1;
      }
  }
}
