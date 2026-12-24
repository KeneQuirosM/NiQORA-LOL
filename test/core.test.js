import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE, ROLES, TRAITS, buildRoster } from '../src/core/champions.js';
import { demoMatches, DEMO_PUUID } from '../src/demo/generator.js';
import { dossier, withSessions, mirror, isPlayable, zoneOf } from '../src/core/match.js';
import { gameStates, featurize, predict, train, PRIOR } from '../src/core/winprob.js';
import { autopsy } from '../src/core/autopsy.js';
import { buildGhost, paceAt15, sample, race, liveGap, poolFor } from '../src/core/ghost.js';
import { patterns, probGreater } from '../src/core/patterns.js';
import { progress } from '../src/core/pacts.js';
import { evaluate, simulate, assignRoles } from '../src/core/draft.js';

const raw = demoMatches(42, 1_766_500_000_000);
const list = withSessions(raw.map(g => dossier(g.match, g.timeline, DEMO_PUUID)));
const frame = (t, blue, red) => ({ timestamp: t, events: [], participantFrames: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, { participantId: i + 1, totalGold: i < 5 ? blue : red, xp: 5000 }])) });
const tl = frames => ({ info: { frames } });

test('la tabla de campeones es válida y cada rol tiene opciones', () => {
  for (const c of BASE.values()) { assert.ok(c.roles.length && c.roles.every(r => ROLES.includes(r)), c.id); for (const t of TRAITS) assert.ok(c[t] >= 0 && c[t] <= 3, `${c.id}.${t}`); }
  for (const r of ROLES) assert.ok([...BASE.values()].filter(c => c.roles[0] === r).length >= 15, r);
});
test('un campeón nuevo de Data Dragon entra con rasgos estimados', () => {
  const c = buildRoster({ Nuevo: { id: 'Nuevo', key: '9999', name: 'Nuevo', tags: ['Tank'], info: {}, stats: {} } }).get('Nuevo');
  assert.equal(c.estimated, true); assert.equal(c.key, 9999); assert.equal(c.front, 3);
});
test('el modelo es simétrico y 50 % en empate', () => {
  const a = gameStates(tl([frame(900_000, 6000, 5000)]))[0], b = gameStates(tl([frame(900_000, 5000, 6000)]))[0];
  assert.ok(Math.abs(predict(a) + predict(b) - 1) < 1e-12); assert.ok(predict(a) > 0.5);
  assert.equal(predict(gameStates(tl([frame(900_000, 5000, 5000)]))[0]), 0.5);
});
test('el primer minuto no dispara la estimación aunque un equipo tenga toda la experiencia', () => {
  const f = frame(60_000, 500, 500); for (const p of Object.values(f.participantFrames)) p.xp = p.participantId <= 5 ? 60 : 0;
  assert.ok(Math.abs(predict(gameStates(tl([f]))[0]) - 0.5) < 0.05);
});
test('las torres cuentan para quien las tira y el Barón caduca', () => {
  const f = [frame(1_500_000, 5000, 5000), frame(1_560_000, 5000, 5000), frame(1_800_000, 5000, 5000)];
  f[1].events = [{ type: 'BUILDING_KILL', teamId: 200, buildingType: 'TOWER_BUILDING', timestamp: 1_510_000 }, { type: 'ELITE_MONSTER_KILL', monsterType: 'BARON_NASHOR', killerTeamId: 100, timestamp: 1_520_000 }];
  const s = gameStates(tl(f));
  assert.deepEqual(s.map(x => x.towers), [0, 1, 1]); assert.deepEqual(s.map(x => x.baron), [0, 1, 0]); assert.equal(featurize(s[1]).length, PRIOR.length);
});
test('la calibración exige 20 partidas y solo se adopta si mejora', () => {
  const g = raw.map(x => ({ timeline: x.timeline, blueWin: x.match.info.participants[0].win }));
  assert.equal(train(g.slice(0, 10)).reason, 'few');
  const r = train(g); assert.equal(r.adopted, r.lossTrained < r.lossPrior); assert.ok(r.weights.every(w => w >= 0 && Number.isFinite(w)));
  const noise = train(g.map((x, i) => ({ ...x, blueWin: i % 2 === 0 }))); assert.ok(noise.weights.every(Number.isFinite));
});
test('borrar muertes nunca perjudica y no altera el pasado', () => {
  list.forEach((d, i) => {
    if (!d.deathList.length) return;
    const r = autopsy(d, raw[i].timeline, PRIOR, [0]);
    r.alt.forEach((p, k) => { if (p.t < r.deaths[0].t) assert.equal(p.p, r.series[k].p); else assert.ok(p.p >= r.series[k].p); });
    assert.ok(r.deaths.every(x => x.cost >= 0)); assert.equal(r.deaths.length, d.deaths);
  });
});
test('los fantasmas excluyen la partida actual y el ideal supera en oro al normal', () => {
  const d = list.at(-1), { games } = poolFor(list, { champion: d.champion, role: d.role, exclude: d.id });
  assert.ok(!games.includes(d));
  const [best, usual, ideal] = ['best', 'usual', 'ideal'].map(m => buildGhost(games, m, d.team));
  assert.ok(games.every(g => paceAt15(g) <= paceAt15(best)));
  assert.ok(sample(ideal.track, 900_000).gold >= sample(usual.track, 900_000).gold);
  ideal.track.forEach((f, i) => assert.equal(f.t, i * 60_000));
  assert.ok(race(d.track, best, d.duration).splits.length >= 3);
  assert.equal(buildGhost([], 'best'), null);
});
test('reflejar conserva los carriles y cambia de base', () => {
  assert.equal(zoneOf({ x: 1500, y: 12_000 }, 100), 'el carril de top'); assert.equal(zoneOf(mirror({ x: 1500, y: 12_000 }), 100), 'el carril de top');
  assert.equal(zoneOf(mirror({ x: 500, y: 500 }), 200), 'tu base');
  const g = buildGhost([{ ...list[0], team: 100 }], 'best', 200); assert.deepEqual({ x: g.track[5].x, y: g.track[5].y }, mirror(list[0].track[5]));
});
test('en vivo, los súbditos se comparan de diez en diez', () => {
  const ghost = { track: [{ t: 0, cs: 0, gold: 0, level: 1, deaths: 0 }, { t: 60_000, cs: 18, gold: 0, level: 2, deaths: 0 }] };
  assert.equal(liveGap({ cs: 10, level: 2, deaths: 0 }, ghost, 60_000).cs, 0);
});
test('los patrones encuentran el defecto sembrado y callan sin datos', () => {
  assert.equal(patterns(list).find(p => p.id === 'chain').strength, 'strong');
  assert.ok(patterns(list.slice(0, 3)).filter(p => p.id !== 'chain').every(p => p.strength === 'nodata'));
  assert.ok(Math.abs(probGreater({ k: 5, n: 10 }, { k: 5, n: 10 }) - 0.5) < 1e-6);
});
test('en modo extremo un fallo borra la racha; en normal resta uno', () => {
  const g = (start, bad) => ({ id: String(start), start, champion: 'Ahri', duration: 2e6, deathList: bad ? [{ t: 60_000, purse: 0 }] : [], session: { lossesBefore: 0, gap: 0 } });
  const games = [g(1), g(2), g(3), g(4, true)];
  assert.equal(progress({ ids: ['first'], since: 0 }, games).streak, 2); assert.equal(progress({ ids: ['first'], since: 0, extreme: true }, games).streak, 0);
  assert.equal(progress({ ids: ['first'], since: 4 }, games).log.length, 1);
});
test('draft: puntuación antisimétrica, sin repetidos y reproducible', () => {
  const R = buildRoster(), t = (...x) => x.map(i => R.get(i)), A = t('Ornn', 'Vi', 'Ahri'), B = t('Jinx', 'Zed');
  assert.ok(Math.abs(evaluate(A, B).score + evaluate(B, A).score) < 1e-9);
  const q = { role: 'MIDDLE', allies: [{ id: 'Vi', role: 'JUNGLE' }], enemies: [{ id: 'Ahri' }], bans: ['Zed'], onlyPool: false }, r = simulate(R, q);
  assert.deepEqual(r, simulate(R, q)); assert.ok(!r.options.some(o => ['Vi', 'Ahri', 'Zed'].includes(o.id)));
  for (const o of r.options) assert.ok(o.low <= o.mid && o.mid <= o.high);
  assert.equal(assignRoles(t('Jinx', 'Thresh', 'LeeSin')).Jinx, 'BOTTOM');
});
test('draft completo también funciona', () => {
  const r = simulate(buildRoster(), { role: 'TOP', allies: [['Vi', 'JUNGLE'], ['Ahri', 'MIDDLE'], ['Jinx', 'BOTTOM'], ['Thresh', 'UTILITY']].map(([id, role]) => ({ id, role })), enemies: ['Ornn', 'LeeSin', 'Zed', 'Ezreal', 'Karma'].map(id => ({ id })), onlyPool: false });
  assert.ok(r.options.every(o => o.low === o.high && !o.threats.length));
});
test('se descartan otros modos y remakes', () => {
  const m = structuredClone(raw[0].match); assert.ok(isPlayable(m)); m.info.mapId = 12; assert.ok(!isPlayable(m)); m.info.mapId = 11; m.info.participants[0].gameEndedInEarlySurrender = true; assert.ok(!isPlayable(m));
});
