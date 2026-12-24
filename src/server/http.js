import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { UserError } from './app.js';
import { RiotError } from '../riot/client.js';

const PUBLIC = fileURLToPath(new URL('../../public/', import.meta.url));
const CORE = fileURLToPath(new URL('../core/', import.meta.url));
/** Módulos del núcleo que también usa el navegador. */
const SHARED = { '/js/ghost.js': 'ghost.js', '/js/match.js': 'match.js' };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const HEADERS = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; font-src 'self'; connect-src 'self'; img-src 'self' https://ddragon.leagueoflegends.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store',
};

async function body(req) {
  if (!/^application\/json/.test(req.headers['content-type'] ?? '')) throw new UserError('Se esperaba JSON.', 415);
  let s = '';
  for await (const c of req) { s += c; if (s.length > 100_000) throw new UserError('Petición demasiado grande.', 413); }
  let v; try { v = JSON.parse(s || '{}'); } catch { throw new UserError('JSON no válido.'); }
  if (!v || typeof v !== 'object') throw new UserError('JSON no válido.');
  return v;
}

export function createServer(app) {
  const routes = {
    'GET /api/state': () => app.state(),
    'GET /api/champions': () => app.champions(),
    'GET /api/matches': () => app.matches(),
    'GET /api/race': q => app.race(q.get('id'), q.get('ghost') ?? 'best'),
    'GET /api/autopsy': q => app.autopsy(q.get('id'), (q.get('without') ?? '').split(',').filter(Boolean).map(Number)),
    'GET /api/patterns': () => app.patterns(),
    'GET /api/pacts': () => app.pacts(),
    'POST /api/pacts': (_, b) => app.setPact(b),
    'POST /api/draft': (_, b) => app.draft(b),
    'POST /api/setup': (_, b) => app.setup(b).then(() => app.state()),
    'POST /api/sync': () => { app.startSync(); return app.state(); },
    'POST /api/demo': (_, b) => app.setDemo(b.on).then(() => app.state()),
    'POST /api/ghost': (_, b) => app.setGhost(b.mode).then(() => ({ ok: true })),
    'POST /api/train': () => app.trainModel(),
    'POST /api/wipe': () => app.wipe().then(() => app.state()),
  };

  return http.createServer(async (req, res) => {
    const send = (code, type, data) => { res.writeHead(code, { ...HEADERS, 'Content-Type': type }); res.end(data); };
    const json = (code, v) => send(code, 'application/json; charset=utf-8', JSON.stringify(v));
    try {
      // Una web ajena no debe poder leer ni tocar esto, ni siquiera con DNS rebinding.
      const host = req.headers.host ?? '', port = req.socket.localPort;
      if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) return json(403, { error: 'Host no permitido.' });
      if (req.method !== 'GET' && req.headers.origin !== `http://${host}`) return json(403, { error: 'Origen no permitido.' });
      const url = new URL(req.url, `http://${host}`);

      if (url.pathname === '/api/events' && req.method === 'GET') {
        res.writeHead(200, { ...HEADERS, 'Content-Type': 'text/event-stream' });
        const push = (type, v) => res.write(`event: ${type}\ndata: ${JSON.stringify(v)}\n\n`);
        const on = { state: () => push('state', app.state()), live: v => push('live', v), select: v => push('select', v) };
        for (const [k, f] of Object.entries(on)) app.on(k, f);
        req.on('close', () => { for (const [k, f] of Object.entries(on)) app.off(k, f); });
        on.state(); push('live', app.live); push('select', { client: app.clientOpen, select: app.select });
        return;
      }
      if (url.pathname.startsWith('/api/')) {
        const route = routes[`${req.method} ${url.pathname}`];
        if (!route) return json(404, { error: 'Ruta desconocida.' });
        return json(200, await route(url.searchParams, req.method === 'POST' ? await body(req) : null));
      }
      if (SHARED[url.pathname]) return send(200, TYPES['.js'], await readFile(join(CORE, SHARED[url.pathname])));
      const name = { '/': 'index.html', '/overlay': 'overlay.html' }[url.pathname] ?? decodeURIComponent(url.pathname);
      const file = normalize(join(PUBLIC, name));
      if (!file.startsWith(PUBLIC.endsWith(sep) ? PUBLIC : PUBLIC + sep)) return json(404, { error: 'No existe.' });
      const data = await readFile(file).catch(() => null);
      return data ? send(200, TYPES[extname(file)] ?? 'application/octet-stream', data) : json(404, { error: 'No existe.' });
    } catch (e) {
      if (e instanceof UserError) return json(e.status, { error: e.message });
      if (e instanceof RiotError) return json(502, { error: e.message });
      console.error(e);
      return json(500, { error: 'Error interno. Mira la consola de NIQORA.' });
    }
  });
}
