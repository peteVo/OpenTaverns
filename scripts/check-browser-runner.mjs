import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
assert(existsSync(new URL('apps/server/dist/index.js', root)), 'Build OpenTaverns before checking the browser runner.');
const cwd = fileURLToPath(root);
const env = Object.fromEntries(Object.entries(process.env)
  .filter(([name]) => !name.startsWith('OPENTAVERNS_') && !name.startsWith('VITE_')));
async function run(args, extraEnvironment = {}) {
  const processUnderTest = spawn(process.execPath, ['scripts/test-e2e.mjs', ...args], {
    cwd, env: { ...env, ...extraEnvironment }, stdio: ['ignore', 'pipe', 'pipe'], timeout: 15000,
  });
  let output = '';
  processUnderTest.stdout.on('data', data => output += data);
  processUnderTest.stderr.on('data', data => output += data);
  const [code] = await once(processUnderTest, 'close');
  return { code, output };
}

for (const args of [['--port=80'], ['--port=65536'], ['--port'], ['--port=3432', '--port=3433']]) {
  const result = await run(args);
  assert.equal(result.code, 1);
  assert.match(result.output, /1024 to 65535/);
}
const pilot = await run([], { OPENTAVERNS_TAILNET_PILOT: '1' });
assert.equal(pilot.code, 1);
assert.match(pilot.output, /Unset OPENTAVERNS_TAILNET_PILOT/);

let requests = 0;
const existing = createServer((_request, reply) => {
  requests++;
  reply.setHeader('Connection', 'close').end('healthy');
});
existing.listen(0, '127.0.0.1');
await once(existing, 'listening');
const port = existing.address().port;
try {
  const result = await run([`--port=${port}`, '--list']);
  assert.equal(result.code, 1);
  assert.match(result.output, /EADDRINUSE/);
  assert.doesNotMatch(result.output, /Listing tests|Total:/);
  assert.equal(requests, 0);
  assert.equal((await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(1000) })).status, 200);
  assert.equal(requests, 1);
} finally {
  await new Promise(resolve => existing.close(resolve));
}
const available = await run([`--port=${port}`, '--list', 'cipher-practice']);
assert.equal(available.code, 0, available.output);
assert(available.output.includes(`OpenTaverns server listening on http://localhost:${port}`));
assert.match(available.output, /ordinary builds keep the Cipher practice route off/);
assert.doesNotMatch(available.output, /Host management \(private\)/);
await assert.rejects(fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(1000) }),
  error => error.cause?.code === 'ECONNREFUSED');
console.log('Browser runner: invalid ports, pilot refusal, occupied port, separate listener and cleanup passed.');
