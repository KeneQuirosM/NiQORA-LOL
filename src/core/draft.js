// Draft: no predice victorias. Puntúa cómo encajan dos composiciones y simula los picks que faltan
// para saber cuánto aguanta cada opción. Siempre devuelve varias lecturas; la decisión es del jugador.
import { ROLES } from './champions.js';

const sum = (t, k) => t.reduce((s, c) => s + c[k], 0);
const sat = (x, full) => 1 - Math.exp((-2 * x) / full); // el tercer iniciador aporta mucho menos que el primero

/** Lo que gana A por sí misma y contra B, en puntos con nombre para poder explicarlos. */
function terms(A, B) {
  if (!A.length) return {};
  const magic = A.reduce((s, c) => s + (c.dmg === 'M' ? 1 : c.dmg === 'H' ? 0.5 : 0), 0) / A.length;
  const carry = Math.max(...A.map(c => c.dps + c.late));
  const t = {
    front: 16 * sat(sum(A, 'front'), 5),
    engage: 12 * sat(sum(A, 'engage'), 6),
    cc: 12 * sat(sum(A, 'cc'), 9),
    dps: 14 * sat(sum(A, 'dps'), 7),
    protect: (8 * carry / 6) * sat(sum(A, 'peel'), 5),
    mix: A.length > 2 ? -14 * Math.max(0, Math.abs(magic - 0.5) - 0.3) / 0.2 : 0,
  };
  if (B.length) {
    const n = B.length, still = B.reduce((s, c) => s + (3 - c.mobility), 0) / (3 * n);
    const openCarry = 1 - sat(sum(B, 'peel') + sum(B, 'cc') / 2, 9);
    t.catch = 12 * sat(sum(A, 'engage') + sum(A, 'cc') / 2, 10) * still;
    t.dive = 14 * sat(sum(A, 'dive'), 8) * openCarry;
    t.siege = 12 * sat(sum(A, 'poke'), 6) * (1 - sat(sum(B, 'engage') + sum(B, 'dive') / 2, 10));
    t.shred = 8 * sat(sum(A, 'dps'), 7) * sat(sum(B, 'front'), 5);
  }
  return t;
}
export const TERM_NAMES = { front: 'Primera línea', engage: 'Iniciación', cc: 'Control', dps: 'Daño sostenido', protect: 'Protección al carry', mix: 'Mezcla de daño',
  catch: 'Cazar objetivos lentos', dive: 'Llegar a su retaguardia', siege: 'Asedio a distancia', shred: 'Romper su primera línea' };

export function evaluate(A, B) {
  const a = terms(A, B), b = terms(B, A);
  const parts = Object.keys(TERM_NAMES).map(k => ({ key: k, name: TERM_NAMES[k], value: (a[k] ?? 0) - (b[k] ?? 0) }));
  return { score: parts.reduce((s, p) => s + p.value, 0), parts };
}

export const phases = T => {
  const n = T.length || 1, e = sum(T, 'early') / n, l = sum(T, 'late') / n;
  return [e, (e + l) / 2 + sat(sum(T, 'engage'), 6) * 0.4, l].map(x => x / 3);
};

/** Asigna roles a picks sin rol conocido probando las combinaciones posibles. */
export function assignRoles(champs, fixed = {}) {
  let best = null;
  const go = (i, used, cost, acc) => {
    if (best && cost >= best.cost) return;
    if (i === champs.length) { best = { cost, acc }; return; }
    const forced = fixed[champs[i].id];
    for (const r of forced ? [forced] : ROLES) {
      if (used.has(r)) continue;
      const at = champs[i].roles.indexOf(r);
      go(i + 1, new Set(used).add(r), cost + (forced ? 0 : at < 0 ? 10 : at * 2), { ...acc, [champs[i].id]: r });
    }
  };
  go(0, new Set(), 0, {});
  return best?.acc ?? {};
}

export function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Tu historial con el campeón, encogido hacia tu media: 2 victorias de 2 no te convierten en experto. */
export function comfort(h, baseline = 0.5) {
  const n = h?.n ?? 0, w = h?.w ?? 0, rate = (w + 12 * baseline) / (n + 12);
  return 30 * (rate - baseline) + 4 * (1 - Math.exp(-n / 6)) + 3 * (1 - Math.exp(-(h?.mastery ?? 0) / 60_000));
}

/** Media de cada campeón en drafts al azar. Se resta para medir encaje con ESTE draft y no lo completo que es el campeón. */
const genericCache = new WeakMap();
function generic(roster, role) {
  if (!genericCache.has(roster)) genericCache.set(roster, {});
  const cache = genericCache.get(roster);
  if (cache[role]) return cache[role];
  const rand = rng(99), all = [...roster.values()], pick = r => { const l = all.filter(c => c.roles[0] === r); return l[Math.floor(rand() * l.length)]; };
  const contexts = Array.from({ length: 80 }, () => [ROLES.filter(r => r !== role).map(pick), ROLES.map(pick)]);
  return (cache[role] = new Map(all.map(c => [c.id, contexts.reduce((s, [a, b]) => s + evaluate([...a, c], b).score, 0) / contexts.length])));
}

export function simulate(roster, { allies = [], enemies = [], bans = [], role, history = {}, baseline = 0.5, onlyPool = true, runs = 220, seed = 7 }) {
  const get = id => roster.get(id);
  const A = allies.filter(p => get(p.id)), B = enemies.filter(p => get(p.id));
  const teamA = A.map(p => get(p.id)), teamB = B.map(p => get(p.id));
  const taken = new Set([...bans, ...A.map(p => p.id), ...B.map(p => p.id)]);
  const free = [...roster.values()].filter(c => !taken.has(c.id));
  const byRole = Object.fromEntries(ROLES.map(r => [r, free.filter(c => c.roles[0] === r || c.roles[1] === r)]));
  const missing = (list, champs) => {
    const known = assignRoles(champs, Object.fromEntries(list.filter(p => p.role).map(p => [p.id, p.role])));
    return ROLES.filter(r => !Object.values(known).includes(r));
  };
  const needA = missing(A, teamA).filter(r => r !== role).slice(0, Math.max(0, 4 - A.length));
  const needB = missing(B, teamB).slice(0, 5 - B.length);

  const known = c => (history[c.id]?.n ?? 0) >= 2 || (history[c.id]?.mastery ?? 0) >= 20_000;
  const inRole = free.filter(c => c.roles.includes(role) || (history[c.id]?.role === role));
  let candidates = onlyPool ? inRole.filter(known) : inRole;
  const widened = onlyPool && candidates.length < 3;
  if (widened) candidates = inRole;

  // Los mismos futuros para todos los candidatos: las diferencias vienen del pick, no del azar.
  const rand = rng(seed), draw = (needs, used) => needs.map(r => { let c; do c = byRole[r][Math.floor(rand() * byRole[r].length)]; while (used.has(c.id)); used.add(c.id); return c; });
  const futures = Array.from({ length: runs }, () => { const used = new Set(); return { a: draw(needA, used), b: draw(needB, used) }; });

  const usual = generic(roster, role);
  const raw = candidates.map(c => futures.map(f => (f.a.includes(c) || f.b.includes(c) ? null // ese futuro es imposible si eliges c
    : evaluate([...teamA, c, ...f.a], [...teamB, ...f.b]).score - usual.get(c.id))));
  // Cada futuro se mide contra el pick medio en ese mismo futuro: así se aísla lo que aporta el campeón.
  const par = futures.map((_, i) => { const v = raw.map(r => r[i]).filter(x => x !== null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0; });

  const rivals = [...new Set(needB.flatMap(r => byRole[r]))], solo = candidates.map(c => evaluate([...teamA, c], teamB).score);
  const hurt = rivals.map(x => candidates.map((c, i) => evaluate([...teamA, c], [...teamB, x]).score - solo[i]));

  const options = candidates.map((c, ci) => {
    const own = comfort(history[c.id], baseline);
    const scores = raw[ci].map((x, i) => (x === null ? null : x - par[i])).filter(x => x !== null);
    scores.sort((x, y) => x - y);
    const q = p => (scores[Math.floor(p * (scores.length - 1))] ?? 0) + own;
    // Amenaza = lo que ese rival te quita a ti por encima de lo que le quita al candidato medio.
    const threats = hurt.map((r, i) => ({ id: rivals[i].id, d: r[ci] - r.reduce((s, x) => s + x, 0) / r.length })).filter(x => x.id !== c.id && x.d < -0.4)
      .sort((x, y) => x.d - y.d).slice(0, 3).map(x => x.id);
    const withC = evaluate([...teamA, c], teamB).parts, before = evaluate(teamA, teamB).parts;
    const adds = withC.map((p, i) => ({ name: p.name, value: p.value - before[i].value })).filter(p => Math.abs(p.value) >= 1).sort((x, y) => Math.abs(y.value) - Math.abs(x.value)).slice(0, 3);
    return { id: c.id, low: q(0.1), mid: q(0.5), high: q(0.9), comfort: own, games: history[c.id]?.n ?? 0, wins: history[c.id]?.w ?? 0, threats, adds, estimated: !!c.estimated };
  });

  const top = k => [...options].sort((x, y) => y[k] - x[k])[0]?.id ?? null;
  options.sort((x, y) => y.mid - x.mid);
  return { options: options.slice(0, 14), considered: options.length, widened,
    picks: { safe: top('low'), balanced: top('mid'), extreme: top('high') },
    now: evaluate(teamA, teamB), phases: { allies: phases(teamA), enemies: phases(teamB) }, unknown: { allies: needA.length, enemies: needB.length } };
}
