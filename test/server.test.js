import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, readdir, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { Store } from '../src/server/store.js';
import { App } from '../src/server/app.js';
import { createServer } from '../src/server/http.js';
import { RiotError } from '../src/riot/client.js';
import { demoMatches, DEMO_PUUID } from '../src/demo/generator.js';

async function boot(t, extra = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'niqora-'));
  const app = await new App(await new Store(dir).init(), { env: {}, dragon: async () => null, live: async () => null, champSelect: async () => ({ client: false, select: null }), ...extra }).init();
  const srv = createServer(app); srv.listen(0, '127.0.0.1'); await once(srv, 'listening'); t.after(() => { srv.closeAllConnections(); srv.close(); });
  const port = srv.address().port, base = `http://127.0.0.1:${port}`;
  return { app, dir, port, base, get: p => fetch(base + p), post: (p, b, h = {}) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', origin: base, ...h }, body: JSON.stringify(b) }) };
}
const status = (port, headers, path = '/api/state') => new Promise(ok => http.get({ host: '127.0.0.1', port, path, headers }, r => { r.resume(); ok(r.statusCode); }));

test('rechaza DNS rebinding, orígenes ajenos y rutas fuera de public', async t => {
  const s = await boot(t);
  assert.equal(await status(s.port, { host: 'malo.example' }), 403);
  assert.equal((await s.post('/api/demo', { on: true }, { origin: 'https://malo.example' })).status, 403);
  assert.equal(await status(s.port, { host: `127.0.0.1:${s.port}` }, '/..%2fpackage.json'), 404);
  assert.equal((await s.get('/api/nada')).status, 404); assert.equal((await s.post('/api/demo', null)).status, 400);
});
test('la demostración responde en todas las vistas', async t => {
  const s = await boot(t); assert.equal((await s.post('/api/demo', { on: true })).status, 200);
  const m = await (await s.get('/api/matches')).json(); assert.equal(m.length, 42);
  for (const g of ['best', 'usual', 'ideal']) assert.equal((await s.get(`/api/race?id=${m[0].id}&ghost=${g}`)).status, 200);
  for (const p of [`/api/autopsy?id=${m[0].id}&without=0`, '/api/patterns', '/api/pacts', '/api/champions', '/', '/overlay', '/js/ghost.js']) assert.equal((await s.get(p)).status, 200, p);
  assert.equal((await s.post('/api/draft', { role: 'MIDDLE' })).status, 200); assert.equal((await s.post('/api/draft', { role: 'X' })).status, 400);
  assert.equal((await s.post('/api/pacts', { ids: ['chain'], extreme: true })).status, 400);
  await s.app.tick(); assert.ok(s.app.live.gap);
});
test('el Riot ID copiado del cliente trae marcas invisibles y se limpian', async t => {
  const seen = [], s = await boot(t, { client: o => ({ account: async (n, g) => { seen.push([n, g, o.key]); throw new RiotError(404, 'no'); } }) });
  const r = await s.post('/api/setup', { riotId: '\u2066KeneQM\u2069 #\u20667117\u2069\u200b', platform: 'la1', key: '\ufeffRGAPI-x\u200b ' });
  assert.deepEqual(seen, [['KeneQM', '7117', 'RGAPI-x']]); assert.match((await r.json()).error, /KeneQM#7117/);
  await s.post('/api/setup', { riotId: 'Ñandú 王#LAN', platform: 'la1', key: 'k' }); assert.deepEqual(seen[1].slice(0, 2), ['Ñandú 王', 'LAN']);
});
test('alta, descarga, reanudación y borrado con una API simulada', async t => {
  const games = new Map(demoMatches(8).map(g => [g.match.metadata.matchId, g])); let calls = 0;
  games.set('ARAM_1', { match: { metadata: { matchId: 'ARAM_1' }, info: { mapId: 12, participants: [] } } });
  const client = () => ({ account: async () => ({ puuid: DEMO_PUUID, gameName: 'Yo', tagLine: 'EUW' }), matchIds: async () => [...games.keys()], ranks: async () => { throw new Error('sin acceso'); }, mastery: async () => [{ championId: 103, championPoints: 9 }],
    match: async id => { calls++; return games.get(id).match; }, timeline: async id => games.get(id).timeline });
  const s = await boot(t, { client }), wait = async () => { while (s.app.sync?.running) await once(s.app, 'state'); };
  assert.equal((await s.post('/api/setup', { riotId: 'SinAlmohadilla', platform: 'euw1', key: 'RGAPI-s' })).status, 400);
  const r = await s.post('/api/setup', { riotId: 'Yo#EUW', platform: 'euw1', key: 'RGAPI-secreta' }); assert.equal(r.status, 200); assert.ok(!(await r.text()).includes('RGAPI'));
  await wait(); assert.equal(s.app.list.length, 8); assert.equal(calls, 9);
  if (process.platform !== 'win32') assert.equal((await stat(join(s.dir, 'settings.json'))).mode & 0o077, 0);
  await s.post('/api/sync', {}); await wait(); assert.equal(calls, 9, 'no vuelve a pedir nada, ni siquiera el ARAM');
  await s.post('/api/wipe', {}); assert.deepEqual(await readdir(s.dir), ['games']); assert.equal(s.app.state().hasKey, false);
});
