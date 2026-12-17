import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { closeSync, constants, fstatSync, fsyncSync, openSync, readSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function canonicalKey(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value) &&
    Buffer.from(value, 'base64url').toString('base64url') === value;
}
function missing(error: unknown) {
  return (error as NodeJS.ErrnoException)?.code === 'ENOENT';
}
function matchesAny(key: Buffer, forbidden: readonly string[]) {
  for (const item of forbidden) {
    if (!canonicalKey(item)) continue;
    if (timingSafeEqual(key, Buffer.from(item, 'base64url'))) return true;
  }
  return false;
}

/** Resolves an isolated 32-byte key for an archive store. When configured,
 * preserves the strict distinct-key rule; otherwise persists one owner-only
 * master secret in the data directory and derives domain-separated keys. */
export function resolveHistoryKey(directory: string, domain: string, options: {
  disabled: boolean; configuredKey?: string; forbiddenKeys: readonly string[];
}): Buffer | null {
  if (options.disabled) return null;
  if (options.configuredKey !== undefined && options.configuredKey !== '') {
    if (!canonicalKey(options.configuredKey)) throw Error('Separate 32-byte history key required.');
    const configured = Buffer.from(options.configuredKey, 'base64url');
    if (matchesAny(configured, options.forbiddenKeys)) throw Error('Separate 32-byte history key required.');
    return configured;
  }
  const path = join(directory, 'history-master-key');
  let raw = '';
  let fd: number | undefined;
  try {
    fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.size <= 0 || stat.size > 64) throw Error('Saved history key is invalid.');
    const bytes = Buffer.alloc(stat.size);
    let offset = 0;
    while (offset < bytes.length) {
      const read = readSync(fd, bytes, offset, bytes.length - offset, null);
      if (read <= 0) throw Error('Saved history key is unreadable.');
      offset += read;
    }
    raw = bytes.toString('utf8').trim();
    if (!canonicalKey(raw) || matchesAny(Buffer.from(raw, 'base64url'), options.forbiddenKeys)) {
      throw Error('Saved history key is invalid.');
    }
  } catch (error) {
    if (!missing(error)) throw error;
    raw = '';
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
  if (!raw) {
    do { raw = randomBytes(32).toString('base64url'); }
    while (matchesAny(Buffer.from(raw, 'base64url'), options.forbiddenKeys));
    const temp = join(directory, `.history-master-key.${randomBytes(8).toString('hex')}.tmp`);
    const writeFd = openSync(temp, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
    try { writeFileSync(writeFd, raw); fsyncSync(writeFd); } finally { closeSync(writeFd); }
    renameSync(temp, path);
  }
  return createHmac('sha256', Buffer.from(raw, 'base64url'))
    .update('OpenTaverns/ArchiveKey/v1\0' + domain)
    .digest();
}
