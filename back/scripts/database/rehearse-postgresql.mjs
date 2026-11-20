// Orquestador opt-in: PostgreSQL y cliente Node dentro de una red interna, sin puertos.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes, X509Certificate } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const backend = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const workspace = resolve(backend, '..');
const nonce = randomBytes(6).toString('hex');
const container = `birdex-pg-rehearsal-${nonce}`;
const runner = `birdex-node-rehearsal-${nonce}`;
const network = `birdex-rehearsal-${nonce}`;
const database = `birdex_rehearsal_${nonce}`;
const childEnv = {
  ...process.env,
  DATABASE_URL: '',
  MIGRATION_DATABASE_URL: '',
  PGHOST: '',
  PGUSER: '',
  PGPASSWORD: '',
  PGDATABASE: '',
  PGPORT: '',
};
const docker = (args) =>
  execFileSync('docker', args, {
    env: childEnv,
    encoding: 'utf8',
    windowsHide: true,
    stdio: 'pipe',
    maxBuffer: 4 * 1024 * 1024,
  }).trim();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const mount = (source, target, readonly = true) => [
  '--mount',
  `type=bind,source=${source},target=${target}${readonly ? ',readonly' : ''}`,
];
let temporary,
  networkCreated = false,
  containerCreated = false,
  runnerAttempted = false;
let phase = 'preflight',
  failure;
let report = {
  checks: [],
  supabaseConnections: 0,
  realEnvironmentLoaded: false,
};

try {
  assert.equal(
    process.env.BIRDEX_ISOLATED_REHEARSAL,
    '1',
    'Explicit rehearsal opt-in required',
  );
  assert.ok(
    !process.env.DATABASE_URL && !process.env.MIGRATION_DATABASE_URL,
    'Clear real URL variables first',
  );
  assert.ok(
    !process.env.DOCKER_HOST ||
      /^(?:npipe|unix):/.test(process.env.DOCKER_HOST),
    'Remote Docker forbidden',
  );
  const context = JSON.parse(docker(['context', 'inspect']))[0];
  assert.match(context.Endpoints.docker.Host, /^(?:npipe|unix):/);
  assert.ok(docker(['info', '--format', '{{.ServerVersion}}']));
  for (const image of ['postgres:17.12', 'node:24.21.0-bookworm-slim'])
    docker(['image', 'inspect', image]);
  const openssl =
    process.env.BIRDEX_TEST_OPENSSL ||
    'C:/Program Files/Git/usr/bin/openssl.exe';
  assert.ok(
    existsSync(openssl),
    'Existing OpenSSL required; no software installed',
  );
  const tempRoot = join(workspace, 'tmp');
  mkdirSync(tempRoot, { recursive: true });
  temporary = mkdtempSync(join(tempRoot, 'birdex-pg-rehearsal-'));
  const reportDirectory = join(temporary, 'report');
  mkdirSync(reportDirectory);
  const passwords = Object.fromEntries(
    ['postgres', 'birdex_runtime', 'birdex_migrator'].map((name) => [
      name,
      randomBytes(32).toString('hex'),
    ]),
  );
  writeFileSync(
    join(temporary, 'credentials.json'),
    JSON.stringify(passwords),
    { mode: 0o600 },
  );
  writeFileSync(join(temporary, 'admin-password'), passwords.postgres, {
    mode: 0o600,
  });
  writeFileSync(
    join(temporary, 'openssl.cnf'),
    '[req]\ndistinguished_name=dn\n[dn]\n[fixture]\nbasicConstraints=critical,CA:TRUE\nsubjectAltName=DNS:birdex-postgres,DNS:localhost,IP:127.0.0.1\nkeyUsage=critical,digitalSignature,keyEncipherment,keyCertSign\n',
  );
  execFileSync(
    openssl,
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-sha256',
      '-nodes',
      '-days',
      '2',
      '-subj',
      '/CN=birdex-postgres',
      '-config',
      join(temporary, 'openssl.cnf'),
      '-extensions',
      'fixture',
      '-keyout',
      join(temporary, 'server.key'),
      '-out',
      join(temporary, 'server.crt'),
    ],
    { windowsHide: true, stdio: 'pipe' },
  );
  assert.ok(
    new X509Certificate(readFileSync(join(temporary, 'server.crt'))).ca,
  );
  phase = 'create internal PostgreSQL';
  docker([
    'network',
    'create',
    '--internal',
    '--label',
    `birdex.rehearsal=${nonce}`,
    network,
  ]);
  networkCreated = true;
  docker([
    'run',
    '--detach',
    '--name',
    container,
    '--label',
    `birdex.rehearsal=${nonce}`,
    '--network',
    network,
    '--network-alias',
    'birdex-postgres',
    ...mount(temporary, '/run/birdex-fixture'),
    '--tmpfs',
    '/var/lib/postgresql/data:rw,size=512m',
    '--env',
    'POSTGRES_PASSWORD_FILE=/run/birdex-fixture/admin-password',
    '--env',
    `POSTGRES_DB=${database}`,
    '--env',
    'POSTGRES_INITDB_ARGS=--auth-host=scram-sha-256 --auth-local=trust',
    '--entrypoint',
    '/bin/sh',
    'postgres:17.12',
    '-ec',
    'cp /run/birdex-fixture/server.crt /tmp/birdex-server.crt; cp /run/birdex-fixture/server.key /tmp/birdex-server.key; chown postgres:postgres /tmp/birdex-server.*; chmod 600 /tmp/birdex-server.key; exec docker-entrypoint.sh postgres -c listen_addresses=* -c ssl=on -c ssl_cert_file=/tmp/birdex-server.crt -c ssl_key_file=/tmp/birdex-server.key',
  ]);
  containerCreated = true;
  const inspected = JSON.parse(docker(['inspect', container]))[0];
  assert.equal(inspected.Config.Labels['birdex.rehearsal'], nonce);
  assert.ok(
    !Object.values(inspected.NetworkSettings.Ports ?? {}).some(
      (bindings) => bindings?.length,
    ),
  );
  assert.equal(
    JSON.parse(docker(['network', 'inspect', network]))[0].Internal,
    true,
  );
  let ready = false;
  for (let i = 0; i < 40; i++) {
    try {
      docker([
        'exec',
        container,
        'pg_isready',
        '-U',
        'postgres',
        '-d',
        database,
      ]);
      ready = true;
      break;
    } catch {
      await sleep(500);
    }
  }
  assert.ok(ready, 'Temporary PostgreSQL not ready');
  console.log(
    'Local PostgreSQL ready; internal network, no published ports, temporary TLS.',
  );
  phase = 'execute isolated Node/TypeORM runner';
  const runnerArgs = [
    'run',
    '--rm',
    '--name',
    runner,
    '--label',
    `birdex.rehearsal=${nonce}`,
    '--network',
    network,
    '--workdir',
    '/workspace/back',
    ...mount(join(backend, 'dist'), '/workspace/back/dist'),
    ...mount(join(backend, 'node_modules'), '/workspace/back/node_modules'),
    ...mount(
      join(backend, 'scripts/database'),
      '/workspace/back/scripts/database',
    ),
    ...mount(join(backend, 'package.json'), '/workspace/back/package.json'),
    ...mount(temporary, '/run/birdex-fixture'),
    ...mount(reportDirectory, '/run/birdex-report', false),
    '--env',
    'BIRDEX_ISOLATED_REHEARSAL=1',
    '--env',
    `BIRDEX_REHEARSAL_DATABASE=${database}`,
    '--env',
    'DATABASE_URL=',
    '--env',
    'MIGRATION_DATABASE_URL=',
    'node:24.21.0-bookworm-slim',
    'node',
    'scripts/database/rehearse-postgresql-runner.mjs',
  ];
  let output;
  try {
    runnerAttempted = true;
    output = docker(runnerArgs);
  } catch (error) {
    if (error.stdout) console.log(String(error.stdout));
    if (error.stderr) console.error(String(error.stderr).slice(0, 1000));
    throw new Error('Isolated Node runner failed');
  }
  console.log(output);
  report = JSON.parse(
    readFileSync(join(reportDirectory, 'result.json'), 'utf8'),
  );
  assert.equal(report.failure, null);
} catch {
  failure = phase;
  process.exitCode = 1;
  console.error(`FAIL ${phase} (sanitized)`);
  if (temporary && existsSync(join(temporary, 'report/result.json'))) {
    report = JSON.parse(
      readFileSync(join(temporary, 'report/result.json'), 'utf8'),
    );
  }
} finally {
  let cleanup = true;
  try {
    // Solo recursos con nombre/etiqueta únicos de esta ejecución, nunca otros servicios.
    const remainingRunner = runnerAttempted
      ? docker([
          'ps',
          '--all',
          '--filter',
          `label=birdex.rehearsal=${nonce}`,
          '--filter',
          `name=^/${runner}$`,
          '--format',
          '{{.Names}}',
        ])
      : '';
    if (remainingRunner) {
      assert.equal(remainingRunner, runner);
      assert.equal(
        docker([
          'inspect',
          '--format',
          '{{ index .Config.Labels "birdex.rehearsal" }}',
          runner,
        ]),
        nonce,
      );
      docker(['rm', '--force', '--volumes', runner]);
    }
    if (containerCreated) {
      assert.equal(
        docker([
          'inspect',
          '--format',
          '{{ index .Config.Labels "birdex.rehearsal" }}',
          container,
        ]),
        nonce,
      );
      docker(['rm', '--force', '--volumes', container]);
    }
    if (networkCreated) {
      assert.equal(
        docker([
          'network',
          'inspect',
          '--format',
          '{{ index .Labels "birdex.rehearsal" }}',
          network,
        ]),
        nonce,
      );
      docker(['network', 'rm', network]);
    }
    if (temporary) {
      const actual = realpathSync(temporary);
      assert.ok(actual.startsWith(resolve(workspace, 'tmp') + sep));
      rmSync(actual, { recursive: true, force: true });
    }
  } catch {
    cleanup = false;
    process.exitCode = 1;
    console.error('FAIL isolated cleanup (sanitized)');
  }
  mkdirSync(join(workspace, 'tmp'), { recursive: true });
  writeFileSync(
    join(workspace, 'tmp/etapa-10b3a2-result.json'),
    JSON.stringify(
      { ...report, cleanup, orchestrationFailure: failure ?? null },
      null,
      2,
    ),
  );
  console.log(
    `Isolated rehearsal: ${report.checks.length} passed; cleanup=${cleanup}; Supabase connections=0`,
  );
}
