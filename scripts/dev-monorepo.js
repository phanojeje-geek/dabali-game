// Serveur de développement local Monorepo — 3 applications strictement isolées à la racine /
//   Landing : http://dabaligame.localhost:3001  (apps/landing uniquement)
//   Jeu PWA : http://game.localhost:3002        (apps/game uniquement — /admin = 404 !)
//   Admin   : http://admin.localhost:3003       (apps/admin à la racine / — jamais /admin !)

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// Clés temporaires locales uniquement pour les tests sur *.localhost
process.env.ADMIN_SECRET_KEY = process.env.ADMIN_SECRET_KEY || 'dabali-local-preview';
process.env.EDITOR_SECRET_KEY = process.env.EDITOR_SECRET_KEY || 'dabali-editor-preview';
process.env.ADMIN_SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || 'dabali-local-session-secret';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.apk': 'application/vnd.android.package-archive',
  '.txt': 'text/plain; charset=utf-8'
};

const apiCache = new Map();
async function getApiHandler(name) {
  if (!apiCache.has(name)) {
    const filePath = path.join(ROOT, 'apps', 'api', 'api', `${name}.js`);
    if (!fs.existsSync(filePath)) return null;
    const mod = await import(pathToFileURL(filePath).href);
    apiCache.set(name, mod.default);
  }
  return apiCache.get(name);
}

function createIsolatedAppServer({ name, rootDir, port, enableApi = false, extraHeaders = {} }) {
  const absRoot = path.resolve(ROOT, rootDir);

  const server = http.createServer(async (req, res) => {
    try {
      for (const [hk, hv] of Object.entries(extraHeaders)) {
        res.setHeader(hk, hv);
      }

      const urlObj = new URL(req.url, `http://localhost:${port}`);
      const pathname = urlObj.pathname;

      // Proxy API local (uniquement pour game et admin, jamais landing)
      if (enableApi && pathname.startsWith('/api/')) {
        const apiName = pathname.slice(5).replace(/\/+$/, '');
        if (!/^[a-z0-9-]+$/i.test(apiName)) {
          res.writeHead(404);
          return res.end('Not found');
        }
        const handler = await getApiHandler(apiName);
        if (!handler) {
          res.writeHead(404);
          return res.end('API not found');
        }

        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        req.body = chunks.length ? Buffer.concat(chunks).toString('utf8') : undefined;

        const wrappedRes = {
          statusCode: 200,
          setHeader(k, v) { res.setHeader(k, v); },
          status(code) { this.statusCode = code; res.statusCode = code; return this; },
          json(obj) {
            if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify(obj));
            return this;
          },
          end(data) { res.end(data); return this; }
        };

        await handler(req, wrappedRes);
        return;
      }

      // Fichiers statiques strictement confinés à absRoot
      let targetRel = pathname === '/' ? '/index.html' : pathname;
      const resolved = path.resolve(absRoot, '.' + targetRel);
      if (!resolved.startsWith(absRoot)) {
        res.writeHead(403);
        return res.end('Forbidden');
      }

      let fileToServe = resolved;
      if (fs.existsSync(fileToServe) && fs.statSync(fileToServe).isDirectory()) {
        fileToServe = path.join(fileToServe, 'index.html');
      }

      if (!fs.existsSync(fileToServe)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end(`404 Not Found sur ${name} (${pathname})`);
      }

      const ext = path.extname(fileToServe).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(fileToServe).pipe(res);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Erreur serveur: ' + err.message);
    }
  });

  server.listen(port, '127.0.0.1', () => {
    console.log(`[${name}] -> http://${name === 'Landing' ? 'dabaligame' : name.toLowerCase()}.localhost:${port}/`);
  });

  return server;
}

console.log('=== DABALI GAME v3 — MONOREPO LOCAL (3 APPLICATIONS ISOLÉES) ===');
createIsolatedAppServer({ name: 'Landing', rootDir: 'apps/landing', port: 3001, enableApi: false });
createIsolatedAppServer({ name: 'Game', rootDir: 'apps/game', port: 3002, enableApi: true });
createIsolatedAppServer({
  name: 'Admin',
  rootDir: 'apps/admin',
  port: 3003,
  enableApi: true,
  extraHeaders: { 'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet' }
});
console.log('Clé Super-Admin locale : dabali-local-preview | Clé Éditeur locale : dabali-editor-preview');
