import type { ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

export const mime: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

export async function serveStaticAsset(dist: string, res: ServerResponse, url: URL): Promise<void> {
  const requested = resolve(dist, '.' + decodeURIComponent(url.pathname));
  const path = requested === dist || requested.startsWith(dist + sep) ? requested : dist;
  try {
    let file = path;
    try {
      if (!(await stat(path)).isFile()) file = resolve(dist, 'index.html');
    } catch {
      file = resolve(dist, 'index.html');
    }
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Run the web development server on port 5173 or build the client.');
  }
}
