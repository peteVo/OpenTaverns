import { lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import type { IncomingMessage } from 'node:http';
import { join, resolve } from 'node:path';

const dnsLabel = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?';
const hostPattern = new RegExp(`^${dnsLabel}\\.${dnsLabel}\\.ts\\.net$`);
const loginPattern = /^[A-Za-z0-9_+.%@-]{1,254}$/;
const marker = 'opentaverns-tailscale-pilot-v1\n';

function privateDirectory(path: string) {
  const stat = lstatSync(path);
  if (!stat.isDirectory() || stat.uid !== process.getuid?.() || (stat.mode & 0o777) !== 0o700 ||
      realpathSync(path) !== path) throw Error('The pilot needs a canonical, owner-only directory.');
}
export function readTailnetPilot(env: NodeJS.ProcessEnv, development: boolean, mode: 'start' | 'check' = 'start') {
  if (env.OPENTAVERNS_TAILNET_PILOT !== '1') return null;
  if (process.platform !== 'linux' || !process.getuid?.() || development ||
      env.OPENTAVERNS_PARTY_LOCAL_PREVIEW === '1' || env.OPENTAVERNS_PARTY_LAUNCH_PREVIEW === '1' ||
      env.OPENTAVERNS_DATA_DIR || env.OPENTAVERNS_ADMIN_KEY ||
      Object.entries(env).some(([key, value]) => /^OPENTAVERNS_.*_PREVIEW$/.test(key) && value === '1')) {
    throw Error('Use a dedicated unprivileged Linux pilot process with no development or other preview flags.');
  }
  const host = env.OPENTAVERNS_TAILNET_HOST ?? '';
  const rawLogins = env.OPENTAVERNS_TAILNET_LOGINS ?? '';
  const logins = new Set(rawLogins.split(','));
  if (!hostPattern.test(host) || rawLogins.length > 1529 || logins.size > 6 ||
      logins.size !== rawLogins.split(',').length || [...logins].some(login => !loginPattern.test(login))) {
    throw Error('The pilot requires an exact .ts.net hostname and one to six explicit Tailscale logins.');
  }
  const root = env.OPENTAVERNS_TAILNET_DIR ?? '';
  const socketPath = join(root, 'serve.sock');
  if (!root.startsWith('/') || resolve(root) !== root || Buffer.byteLength(socketPath) > 103) {
    throw Error('The pilot requires a short absolute private directory path.');
  }
  if (!/^[A-Za-z0-9_-]{43}$/.test(env.OPENTAVERNS_PARTY_IDENTITY_KEY ?? '') ||
      Buffer.from(env.OPENTAVERNS_PARTY_IDENTITY_KEY!, 'base64url').toString('base64url') !== env.OPENTAVERNS_PARTY_IDENTITY_KEY) {
    throw Error('The pilot requires its own persistent party identity key.');
  }
  privateDirectory(root);
  const markerPath = join(root, 'pilot-format');
  const dataPath = join(root, 'state');
  const contents = readdirSync(root);
  if (contents.some(entry => entry !== 'pilot-format' && entry !== 'state')) {
    throw Error('The pilot directory contains an existing socket or unexpected files.');
  }
  if (contents.length) {
    if (!contents.includes('pilot-format')) throw Error('This directory is not dedicated pilot storage.');
    const stat = lstatSync(markerPath);
    if (!stat.isFile() || stat.uid !== process.getuid() || (stat.mode & 0o777) !== 0o600 ||
        stat.nlink !== 1 || stat.size !== Buffer.byteLength(marker) ||
        readFileSync(markerPath, 'utf8') !== marker) throw Error('This directory is not dedicated pilot storage.');
  } else if (mode === 'start') writeFileSync(markerPath, marker, { flag: 'wx', mode: 0o600 });
  if (contents.includes('state')) {
    privateDirectory(dataPath);
    // Inspect only the lock path. A check must never touch a lock or inspect live match state.
    if (mode === 'check') {
      try {
        lstatSync(join(dataPath, 'server.lock'));
        throw Error('Pilot state has a server lock. Verify the pilot is stopped before reuse.');
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }
    }
  } else if (mode === 'start') {
    try { mkdirSync(dataPath, { mode: 0o700 }); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error; }
    privateDirectory(dataPath);
  }
  const origin = 'https://' + host;

  function accepts(req: IncomingMessage, upgrade = false) {
    if (req.socket.remoteAddress !== undefined || req.socket.localAddress !== undefined ||
        !req.url?.startsWith('/') || req.url.startsWith('//') ||
        !['GET', 'HEAD', 'POST'].includes(req.method ?? '')) return false;
    const path = req.url.split('?', 1)[0]!;
    if (/%|\\|(?:^|\/)\.{1,2}(?:\/|$)/.test(path)) return false;
    const protectedNames = new Set(['host','origin','cookie','sec-fetch-site','x-forwarded-host','x-forwarded-proto','tailscale-user-login']);
    const seen = new Set<string>();
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const name = req.rawHeaders[i]!.toLowerCase();
      if (name === 'forwarded' || (name.startsWith('x-forwarded-') &&
          !['x-forwarded-for','x-forwarded-host','x-forwarded-proto'].includes(name))) return false;
      if (protectedNames.has(name)) {
        if (seen.has(name)) return false;
        seen.add(name);
      }
    }
    const headers = req.headers;
    const login = headers['tailscale-user-login'];
    if (headers.host !== 'localhost' || headers['x-forwarded-host'] !== host ||
        headers['x-forwarded-proto'] !== 'https' || typeof login !== 'string' || !logins.has(login)) return false;
    const site = headers['sec-fetch-site'];
    if (site !== undefined && !['none', 'same-origin'].includes(site)) return false;
    return upgrade || req.method === 'POST' || headers.origin !== undefined ? headers.origin === origin : true;
  }
  return { origin, socketPath, dataPath, accepts };
}
