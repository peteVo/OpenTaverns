import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve, sep } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createInterface } from 'node:readline';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);
const portArgs = args.filter(arg => arg === '--port' || arg.startsWith('--port='));
const portArg = portArgs[0]?.slice('--port='.length) ?? '3102';
const port = Number(portArg);
if (portArgs.length > 1 || !/^[1-9]\d{3,4}$/.test(portArg) || port < 1024 || port > 65535) {
  throw Error('Use exactly one --port=PORT option to override the default (1024 to 65535).');
}
const url = `http://127.0.0.1:${port}`;
const scenarios = args.includes('--development');
if (process.env.OPENTAVERNS_TAILNET_PILOT === '1') {
  throw Error('Unset OPENTAVERNS_TAILNET_PILOT for browser tests. The synthetic pilot fixture starts its own isolated server.');
}
const dataRoot = resolve(root, '.test-data');
mkdirSync(dataRoot, { recursive: true });
const dataDirectory = mkdtempSync(resolve(dataRoot, 'e2e-'));
const server = spawn(process.execPath, [resolve(root, 'apps/server/dist/index.js'), `--port=${port}`, '--loopback', ...(scenarios ? ['--development'] : [])], { cwd: root, stdio: ['ignore','pipe','inherit'], env: { ...process.env, OPENTAVERNS_DATA_DIR: dataDirectory, OPENTAVERNS_ADMIN_KEY: 'e2e-only-key-abcdefghijklmnopqrstuvwxyz0123456789' } });
let ownsListener = false;
createInterface({ input: server.stdout, crlfDelay: Infinity }).on('line', line => {
  if (line === `OpenTaverns server listening on http://localhost:${port}`) ownsListener = true;
  if (!line.includes('Host management (private)')) process.stdout.write(line + '\n');
});
let tests;
const stop = () => { tests?.kill(); server.kill(); };
process.once('SIGINT', stop);
process.once('SIGTERM', stop);

try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null || server.signalCode !== null) throw Error('The test server exited before it was ready.');
    // The child emits this line only after its own successful listen callback.
    // Avoid probing an unrelated local service if the port is already in use.
    if (ownsListener) {
      try { if ((await fetch(`${url}/health`, { redirect: 'error', signal: AbortSignal.timeout(500) })).ok) { ready = true; break; } } catch { /* Retry while the server starts. */ }
    }
    await delay(100);
  }
  if (!ready) throw Error('The test server did not become ready.');
  tests = spawn(process.execPath, [resolve(root, 'node_modules/playwright/cli.js'), 'test', ...args.filter(arg => arg !== '--development' && !portArgs.includes(arg))], { cwd: root, stdio: 'inherit', env: { ...process.env, OPENTAVERNS_E2E_PORT: String(port), OPENTAVERNS_E2E_SCENARIOS: scenarios ? '1' : '' } });
  const [code] = await once(tests, 'exit');
  process.exitCode = code ?? 1;
} finally {
  for (const child of [tests, server]) {
    if (!child || child.exitCode !== null || child.signalCode !== null) continue;
    child.kill();
    await Promise.race([once(child, 'exit'), delay(2000)]);
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
  }
  if (dataDirectory.startsWith(dataRoot + sep)) rmSync(dataDirectory, { recursive: true, force: true });
}
