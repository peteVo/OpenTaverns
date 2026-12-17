import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isNewGame, type GameId } from '@opentaverns/game-catalog';
import { randomBytes } from 'node:crypto';

// ponytail: synchronous snapshots suit one friend-game server; use a database if write latency becomes material.
export class TableStore<T extends { code: string; partyLink?: object; gameId?: GameId }> {
  readonly adminKey: string;
  private readonly lock: string;
  constructor(readonly directory: string, adminKey?: string) {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    this.lock = join(directory, 'server.lock');
    if (existsSync(this.lock)) {
      const pid = Number(readFileSync(this.lock, 'utf8'));
      if (!Number.isInteger(pid) || pid <= 0) throw Error('Invalid data-directory lock. Inspect server.lock before removing it.');
      try { process.kill(pid, 0); throw Error('Another server is using this data directory.'); }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error; }
      unlinkSync(this.lock);
    }
    writeFileSync(this.lock, String(process.pid), { flag: 'wx', mode: 0o600 });
    const keyPath = join(directory, 'admin-key');
    this.adminKey = adminKey || (existsSync(keyPath) ? readFileSync(keyPath, 'utf8').trim() : randomBytes(32).toString('base64url'));
    if (this.adminKey.length < 32 || this.adminKey.length > 200) { this.close(); throw Error('OPENTAVERNS_ADMIN_KEY must have 32–200 characters.'); }
    if (!adminKey && !existsSync(keyPath)) this.atomicWrite(keyPath, this.adminKey);
  }
  private path(code: string, linked: boolean, legacyPreview = false) {
    if (!/^[A-Z0-9]{6}$/.test(code)) throw Error('Invalid table storage code.');
    // Older builds only load six-character JSON names and must not serve linked rooms.
    return join(this.directory, `${code}${linked ? '.party' : legacyPreview ? '.preview' : ''}.json`);
  }
  private atomicWrite(path: string, data: string) {
    const temp = `${path}.tmp`;
    const fd = openSync(temp, 'w', 0o600);
    try { writeFileSync(fd, data); fsyncSync(fd); } finally { closeSync(fd); }
    renameSync(temp, path);
  }
  load(): T[] {
    const seen = new Set<string>();
    return readdirSync(this.directory).filter(name => /^[A-Z0-9]{6}(?:\.(?:party|preview))?\.json$/.test(name)).map(name => {
      const file = JSON.parse(readFileSync(join(this.directory, name), 'utf8')) as { version: number; table: T };
      const code = name.slice(0, 6);
      const validLegacyPreview = name.endsWith('.preview.json') && !file.table.partyLink && !!file.table.gameId && isNewGame(file.table.gameId);
      const validNormal = name.endsWith('.party.json') ? !!file.table.partyLink : !name.endsWith('.preview.json') && !file.table.partyLink;
      if (file.version !== 1 || file.table?.code !== code || (!validNormal && !validLegacyPreview) || seen.has(code)) {
        throw Error(`Unsupported or damaged table snapshot: ${name}`);
      }
      seen.add(code);
      return file.table;
    });
  }
  save(table: T) {
    const target = this.path(table.code, !!table.partyLink, false);
    this.atomicWrite(target, JSON.stringify({ version: 1, table }));
    if (!table.partyLink && table.gameId && isNewGame(table.gameId)) {
      const legacy = this.path(table.code, false, true);
      if (existsSync(legacy)) unlinkSync(legacy);
    }
  }
  delete(code: string, linked = false) {
    const normal = this.path(code, linked, false);
    if (existsSync(normal)) unlinkSync(normal);
    else if (!linked) unlinkSync(this.path(code, false, true));
  }
  close() { if (existsSync(this.lock) && readFileSync(this.lock, 'utf8') === String(process.pid)) unlinkSync(this.lock); }
}
