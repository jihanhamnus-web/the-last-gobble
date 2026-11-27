// Static development server for game/ (Node 22+, stdlib only).
// Usage: node serve.ts [--port 8080]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const gameDir = path.resolve(fileURLToPath(new URL('./game', import.meta.url)));

const cliArgs = process.argv.slice(2);
const portFlagIdx = cliArgs.indexOf('--port');
const parsedPort = portFlagIdx >= 0 ? Number(cliArgs[portFlagIdx + 1]) : 8080;
const listenPort = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 8080;

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.txt': 'text/plain; charset=utf-8',
};

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
  let relPath: string;
  try {
    relPath = decodeURIComponent(reqUrl.pathname);
  } catch {
    res.writeHead(400).end('Bad Request');
    return;
  }

  if (relPath.endsWith('/')) relPath += 'index.html';
  const target = path.resolve(gameDir, '.' + path.posix.normalize('/' + relPath));
  if (target !== gameDir && !target.startsWith(gameDir + path.sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  let stat: fs.Stats;
  try {
    stat = fs.statSync(target);
    if (!stat.isFile()) {
      res.writeHead(404).end('Not Found');
      return;
    }
  } catch {
    res.writeHead(404).end('Not Found');
    return;
  }

  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, {
    'Content-Type': CONTENT_TYPES[ext] ?? 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(target).pipe(res);
});

server.listen(listenPort, '127.0.0.1', () => {
  console.log(`Serving The Last Gobble at http://127.0.0.1:${listenPort}`);
});
