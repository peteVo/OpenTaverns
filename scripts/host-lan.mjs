import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function isTailscaleIpv4(ip) {
  const parts = ip.split('.').map(Number);
  return parts.length === 4 && parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127;
}

export function isLanIpv4(ip) {
  return /^(10|192\.168)\./.test(ip) || /^172\.(1[6-9]|2\d|3[01])\./.test(ip);
}

export function subnetForIpv4(ip) {
  const parts = ip.split('.');
  return parts.length === 4 ? `${parts[0]}.${parts[1]}.${parts[2]}.0/24` : '';
}

export function detectAddresses(ifaces = networkInterfaces()) {
  const lan = [];
  const tailscale = [];
  for (const [name, entries] of Object.entries(ifaces)) {
    if (/wsl|hyper-v|virtual|vmware|virtualbox|docker|loopback/i.test(name)) continue;
    for (const info of entries ?? []) {
      if (info.family !== 'IPv4' || info.internal) continue;
      if (isTailscaleIpv4(info.address)) tailscale.push(info.address);
      else if (isLanIpv4(info.address)) lan.push(info.address);
    }
  }
  return { lan, tailscale };
}

export function ufwBlocksPort(output, port) {
  if (!output || !/Status:\s*active/i.test(output)) return false;
  const rule = new RegExp(`\\b${port}(?:/tcp)?\\b.*\\bALLOW\\b`, 'i');
  return !output.split('\n').some(line => rule.test(line));
}

function main() {
  const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const args = process.argv.slice(2);
  const noBuild = args.includes('--no-build');
  const port = Number(args.find(a => a.startsWith('--port='))?.slice(7) || process.env.PORT || 3000);
  const serverEntry = resolve(root, 'apps/server/dist/index.js');
  const webEntry = resolve(root, 'apps/web/dist/index.html');

  if (!noBuild && (!existsSync(serverEntry) || !existsSync(webEntry))) {
    console.log('Building OpenTaverns before starting LAN host…');
    const build = spawnSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' });
    if (build.status !== 0) process.exit(build.status ?? 1);
  }

  const { lan, tailscale } = detectAddresses();
  console.log('\n=== OpenTaverns Host ===');
  console.log(`Local:     http://localhost:${port}`);
  for (const ip of lan) console.log(`Wi-Fi LAN: http://${ip}:${port}`);
  for (const ip of tailscale) console.log(`Tailscale: http://${ip}:${port}`);

  const ufw = spawnSync('ufw', ['status'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  if (ufw.status === 0 && ufwBlocksPort(ufw.stdout, port)) {
    const subnet = lan[0] ? subnetForIpv4(lan[0]) : '192.168.1.0/24';
    console.log(`\nFirewall notice: ufw is active and port ${port} may be blocked on LAN.`);
    console.log(`Allow same Wi-Fi phones with:\n  sudo ufw allow from ${subnet} to any port ${port} proto tcp`);
  }
  console.log('========================\n');

  const child = spawn(process.execPath, [serverEntry, `--port=${port}`], { cwd: root, stdio: 'inherit', env: process.env });
  const stop = sig => child.kill(sig);
  process.once('SIGINT', () => stop('SIGINT'));
  process.once('SIGTERM', () => stop('SIGTERM'));
  child.once('exit', code => process.exit(code ?? 0));
}

if (import.meta.url === `file://${process.argv[1]}`) main();
