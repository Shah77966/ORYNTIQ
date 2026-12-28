import { spawn, spawnSync } from 'node:child_process';
import pg from 'pg';
import {
  E2E_BASE_URL,
  E2E_PORT,
  E2E_SMTP_HTTP_URL,
  buildE2eEnv,
} from './e2e-env.mjs';

const env = buildE2eEnv();
const serverEnv = { ...env, DATABASE_URL: env.DATABASE_URL };

function runStep(label, args) {
  console.log(`[e2e-server] ${label}`);
  const result = spawnSync(process.execPath, args, { env: serverEnv, stdio: 'inherit' });
  if (result.status !== 0) {
    console.error(`[e2e-server] ${label} failed with exit code ${result.status}`);
    process.exit(result.status || 1);
  }
}

async function clearTestSchema() {
  const url = new URL(env.DATABASE_URL);
  const databaseName = url.pathname.replace(/^\//, '');
  if (!databaseName.endsWith('_test')) {
    throw new Error(
      `Refusing to clear database "${databaseName}": the E2E harness only resets databases whose name ends with "_test".`,
    );
  }
  url.searchParams.delete('schema');
  console.log(`[e2e-server] clearing schema public in test database "${databaseName}"`);
  const client = new pg.Client({ connectionString: url.toString() });
  await client.connect();
  try {
    await client.query('DROP SCHEMA IF EXISTS public CASCADE');
    await client.query('CREATE SCHEMA public');
  } finally {
    await client.end();
  }
}

runStep('building production bundle', ['node_modules/next/dist/bin/next', 'build']);

try {
  await clearTestSchema();
} catch (error) {
  console.error(`[e2e-server] ${error.message}`);
  process.exit(1);
}
runStep('applying migrations', ['node_modules/prisma/build/index.js', 'migrate', 'deploy']);
runStep('seeding test database', ['scripts/seed.mjs']);

const children = [];
let shuttingDown = false;

const smtp = spawn(process.execPath, ['scripts/e2e-smtp.mjs'], {
  env: serverEnv,
  stdio: 'inherit',
});
children.push(smtp);

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) child.kill();
  }
  process.exit(code);
}

process.on('SIGTERM', () => shutdown(0));
process.on('SIGINT', () => shutdown(0));
process.on('SIGBREAK', () => shutdown(0));

smtp.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`[e2e-server] SMTP capture exited with code ${code}`);
    shutdown(1);
  }
});

async function waitForSmtp() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(`${E2E_SMTP_HTTP_URL}/health`);
      if (response.ok) return;
    } catch {
      // not ready yet
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('SMTP capture server did not become ready.');
}

try {
  await waitForSmtp();
} catch (error) {
  console.error(`[e2e-server] ${error.message}`);
  shutdown(1);
}

console.log(`[e2e-server] starting Next.js production server on ${E2E_BASE_URL}`);
const next = spawn(
  process.execPath,
  ['node_modules/next/dist/bin/next', 'start', '-p', String(E2E_PORT)],
  { env: serverEnv, stdio: 'inherit' },
);
children.push(next);

next.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`[e2e-server] Next.js server exited with code ${code}`);
    shutdown(code || 1);
  }
});
