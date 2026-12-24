// El fantasma: tu propia historia convertida en rival.
import { frameAt, mirror } from './match.js';

export const SPLITS = [5, 10, 15, 20, 25, 30].map(m => m * 60_000);
const SUM = ['cs', 'gold', 'deaths', 'kills', 'assists'];
const HORIZON = 45;

/** Ritmo a los 15: oro ganado menos lo que regalaste al morir. Solo con oro, una partida de muchas muertes podría ser "la mejor". */
export const paceAt15 = d => { const f = frameAt(d.track, 900_000); return f.gold - 300 * f.deaths; };
const at = (d, m) => { const f = d.track[m]; return f && f.t <= d.duration ? f : null; };
const median = a => { const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

/** Mismo campeón si hay al menos 3 partidas; si no, mismo rol; si no, todas. */
export function poolFor(all, { champion, role, exclude }) {
  const rest = all.filter(d => d.id !== exclude);
  const same = rest.filter(d => d.champion === champion);
  if (same.length >= 3) return { games: same, basis: 'champion' };
  const lane = rest.filter(d => role && d.role === role);
  if (lane.length >= 3) return { games: lane, basis: 'role' };
  return { games: rest, basis: 'all' };
}

export function buildGhost(games, mode = 'best', team = 100) {
  const facing = d => f => (d.team === team ? f : { ...f, ...mirror(f) }); // el fantasma corre siempre desde tu lado
  if (!games.length) return null;
  const best = games.reduce((a, b) => (paceAt15(b) > paceAt15(a) ? b : a));
  if (mode === 'best') return { mode, source: best.id, champion: best.champion, start: best.start, n: games.length, track: best.track.map(facing(best)) };

  if (mode === 'usual') {
    const track = [];
    for (let m = 0; m <= HORIZON; m++) {
      const f = games.map(d => at(d, m)).filter(Boolean);
      if (f.length < Math.max(2, games.length / 3)) break; // pocas partidas llegan tan lejos: la mediana engañaría
      const row = { t: m * 60_000, level: Math.round(median(f.map(x => x.level))), x: null, y: null };
      for (const k of SUM) row[k] = Math.round(median(f.map(x => x[k])));
      track.push(row);
    }
    return track.length ? { mode, n: games.length, track } : null;
  }

  // 'ideal': como la "suma de los mejores" de un speedrun, tu mejor tramo de cada 5 minutos encadenado.
  const track = [{ ...facing(best)(best.track[0]), t: 0 }];
  for (let s = 0; s < HORIZON; s += 5) {
    const seg = games.filter(d => at(d, s + 5));
    if (!seg.length) break;
    const top = seg.reduce((a, b) => (at(b, s + 5).gold - at(b, s).gold > at(a, s + 5).gold - at(a, s).gold ? b : a));
    const base = track[track.length - 1], from = at(top, s);
    for (let m = s + 1; m <= s + 5; m++) {
      const f = facing(top)(at(top, m)), row = { t: m * 60_000, x: f.x, y: f.y, level: Math.max(base.level, f.level) };
      for (const k of SUM) row[k] = base[k] + f[k] - from[k];
      track.push(row);
    }
  }
  return { mode, n: games.length, track };
}

const lerp = (a, b, k) => a + (b - a) * k;
/** Estado interpolado del fantasma en un instante cualquiera. */
export function sample(track, ms) {
  const a = frameAt(track, ms), b = track[track.indexOf(a) + 1];
  if (!b) return { ...a, over: ms > a.t };
  const k = Math.max(0, (ms - a.t) / (b.t - a.t));
  const out = { ...a, t: ms };
  for (const f of ['cs', 'gold']) out[f] = Math.round(lerp(a[f], b[f], k));
  if (a.x != null && b.x != null) {
    // Un salto enorme en un minuto es una vuelta a base, no un paseo: no se interpola.
    const far = Math.hypot(b.x - a.x, b.y - a.y) > 9000;
    out.x = far ? (k < 0.5 ? a.x : b.x) : lerp(a.x, b.x, k);
    out.y = far ? (k < 0.5 ? a.y : b.y) : lerp(a.y, b.y, k);
  }
  return out;
}

export function race(track, ghost, until) {
  const splits = SPLITS.filter(t => t <= until && t <= ghost.track.at(-1).t).map(t => {
    const a = sample(track, t), g = sample(ghost.track, t);
    return { t, me: pick(a), ghost: pick(g), gap: { cs: a.cs - g.cs, gold: a.gold - g.gold, deaths: a.deaths - g.deaths, level: a.level - g.level } };
  });
  return { splits };
}
const pick = ({ cs, gold, level, deaths }) => ({ cs, gold, level, deaths });

/** Carrera en vivo. El cliente publica los CS de diez en diez, así que el fantasma se redondea igual. */
export function liveGap(me, ghost, ms) {
  const g = sample(ghost.track, ms), ten = n => Math.floor(n / 10) * 10;
  return { ghost: { cs: ten(g.cs), level: g.level, deaths: g.deaths, over: !!g.over },
    cs: ten(me.cs) - ten(g.cs), level: me.level - g.level, deaths: me.deaths - g.deaths };
}
