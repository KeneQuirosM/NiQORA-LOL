import test from 'node:test';
import assert from 'node:assert/strict';
import { Limiter } from '../src/riot/limiter.js';
import { RiotClient } from '../src/riot/client.js';
import { cleanSession, parseLockfile } from '../src/local/lcu.js';
import { ownRow, readLive } from '../src/local/live.js';

const fakeClock = () => { let t = 0; return { now: () => t, sleep: async ms => { t += ms; } }; };
const reply = (status, body = {}, headers = {}) => new Response(JSON.stringify(body), { status, headers });

test('nunca supera 20/s ni 100/2 min', async () => {
  const c = fakeClock(), l = new Limiter(c), at = [];
  await Promise.all(Array.from({ length: 250 }, () => l.take('app', 'm').then(() => at.push(c.now()))));
  for (const t of at) { assert.ok(at.filter(x => x >= t && x < t + 1000).length <= 20); assert.ok(at.filter(x => x >= t && x < t + 120_000).length <= 100); }
});
test('aprende los límites de las cabeceras, incluido el del método', async () => {
  const c = fakeClock(), l = new Limiter(c); await l.take('app', 'm');
  l.learn('app', 'm', new Headers({ 'x-app-rate-limit': '500:10', 'x-method-rate-limit': '2:10' }));
  await l.take('app', 'm'); assert.equal(c.now(), 0); await l.take('app', 'm'); assert.ok(c.now() >= 10_000);
});
test('respeta Retry-After y manda la clave en la cabecera, no en la URL', async () => {
  const c = fakeClock(), seen = []; let n = 0;
  const r = new RiotClient({ key: 'RGAPI-x', platform: 'la1', limiter: new Limiter(c), fetch: async (u, o) => { seen.push([u, o]); return n++ ? reply(200, { ok: 1 }) : reply(429, {}, { 'retry-after': '7', 'x-rate-limit-type': 'application' }); } });
  await r.account('Ñandú', 'LAN'); assert.ok(c.now() >= 7000);
  assert.ok(seen[0][0].startsWith('https://americas.api.riotgames.com/riot/account/')); assert.ok(!seen[0][0].includes('RGAPI')); assert.equal(seen[0][1].headers['X-Riot-Token'], 'RGAPI-x');
});
test('una clave caducada no se reintenta', async () => {
  let n = 0; const r = new RiotClient({ key: 'x', platform: 'euw1', limiter: new Limiter(fakeClock()), fetch: async () => { n++; return reply(403); } });
  await assert.rejects(r.match('EUW1_1'), /caducan/); assert.equal(n, 1);
});
test('SEA usa asia para cuentas y sea para partidas', async () => {
  const u = [], r = new RiotClient({ key: 'x', platform: 'oc1', limiter: new Limiter(fakeClock()), fetch: async x => { u.push(x); return reply(200, []); } });
  await r.account('a', 'b'); await r.matchIds('p'); assert.match(u[0], /^https:\/\/asia\./); assert.match(u[1], /^https:\/\/sea\./);
});
test('la selección se limpia: ni nombres, ni identificadores, ni picks sin bloquear', () => {
  const p = (cellId, championId, assignedPosition) => ({ cellId, championId, assignedPosition, gameName: 'SECRETO', puuid: 'SECRETO', summonerId: 777123, championPickIntent: 99 });
  const out = cleanSession({ localPlayerCellId: 1, myTeam: [p(0, 11, 'jungle'), p(1, 0, 'middle'), p(2, 55, 'top')], theirTeam: [p(5, 222, '')],
    bans: { myTeamBans: [1], theirTeamBans: [0] }, actions: [[{ type: 'pick', actorCellId: 0, championId: 11, completed: true }, { type: 'pick', actorCellId: 2, championId: 55, completed: false }, { type: 'pick', actorCellId: 5, championId: 222, completed: true }]] });
  assert.deepEqual(out, { role: 'MIDDLE', picked: null, allies: [{ key: 11, role: 'JUNGLE' }], enemies: [{ key: 222, role: null }], bans: [1] });
});
test('en vivo solo sale tu fila', async () => {
  const mk = (riotId, c) => ({ riotId, championName: c, rawChampionName: `game_character_displayname_${c}`, level: 9, position: 'MIDDLE', scores: { creepScore: 70, kills: 1, deaths: 2, assists: 3 } });
  const db = { '/liveclientdata/gamestats': { gameTime: 600.5, mapNumber: 11 }, '/liveclientdata/activeplayername': 'Yo#EUW', '/liveclientdata/playerlist': [mk('Rival#1', 'Zed'), mk('Yo#EUW', 'Ahri')] };
  const v = await readLive(async p => db[p]); assert.equal(v.me.champion, 'Ahri'); assert.equal(v.t, 600_500); assert.ok(!JSON.stringify(v).includes('Zed'));
  assert.equal(ownRow('Nadie#0', db['/liveclientdata/playerlist']), null); assert.equal(await readLive(async () => { throw new Error('cerrado'); }), null);
});
test('lockfile', () => { assert.deepEqual(parseLockfile('LeagueClient:123:50123:clave:https'), { port: 50123, password: 'clave' }); assert.equal(parseLockfile('roto'), null); });
