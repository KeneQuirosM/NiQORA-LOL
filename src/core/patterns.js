// Patrones: ¿qué haces distinto cuando pierdes? Cada uno compara dos situaciones de tus propias partidas
// y dice con cuánta seguridad la diferencia es real y no suerte.
import { mirror } from './match.js';

const CHAIN = 150_000;

/** P(tasa A > tasa B) con previas Beta(2,2) y aproximación normal de las posteriores. */
export function probGreater(a, b) {
  const post = ({ k, n }) => { const x = k + 2, m = n + 4; return { mu: x / m, v: (x * (m - x)) / (m * m * (m + 1)) }; };
  const A = post(a), B = post(b);
  return cdf((A.mu - B.mu) / Math.sqrt(A.v + B.v));
}
function cdf(z) { // Abramowitz-Stegun 26.2.17
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const tail = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z >= 0 ? 1 - tail : tail;
}

const count = (list, yes) => ({ k: list.filter(yes).length, n: list.length });
const splitWins = (list, inA, eligible = () => true) => {
  const l = list.filter(eligible);
  return [count(l.filter(inA), d => !d.win), count(l.filter(d => !inA(d)), d => !d.win)];
};
export const chained = d => d.deathList.filter((x, i) => i > 0 && x.t - d.deathList[i - 1].t <= CHAIN);

export function patterns(list) {
  const out = [];
  // a siempre es la situación sospechosa; la tasa mide algo malo.
  const add = (id, title, metric, la, a, lb, b, pact, explain) => {
    const enough = a.n >= 6 && b.n >= 6, sure = enough ? probGreater(a, b) : null;
    const strength = !enough ? 'nodata' : sure >= 0.975 ? 'strong' : sure >= 0.85 ? 'hint' : 'none';
    out.push({ id, title, metric, a: { label: la, ...a }, b: { label: lb, ...b }, sure, strength, pact, explain });
  };

  const after = { k: 0, n: 0 }, any = { k: 0, n: 0 };
  for (const d of list) {
    d.deathList.forEach((x, i) => { if (x.t + CHAIN <= d.duration) { after.n++; if (d.deathList[i + 1]?.t - x.t <= CHAIN) after.k++; } });
    for (let t = 0; t + CHAIN <= d.duration; t += CHAIN) { any.n++; if (d.deathList.some(x => x.t >= t && x.t < t + CHAIN)) any.k++; }
  }
  add('chain', 'Mueres en cadena', 'Probabilidad de morir en 2:30', 'Justo después de morir', after, 'En un momento cualquiera', any, 'chain',
    'Una muerte aislada se remonta. Dos seguidas regalan oro, oleadas y el siguiente objetivo.');

  const late = splitWins(list, d => d.session.index >= 4);
  add('session', 'Pierdes más en sesiones largas', 'Derrotas', 'Partida 4 o posterior de la sesión', late[0], 'Partidas 1 a 3', late[1], 'stop',
    'Una sesión termina cuando pasas más de una hora sin jugar.');
  const re = splitWins(list, d => d.session.lossesBefore >= 1 && d.session.gap < 900_000);
  add('requeue', 'Volver a jugar en caliente te cuesta', 'Derrotas', 'Menos de 15 min después de perder', re[0], 'El resto', re[1], 'stop',
    'Mide si entrar a otra partida enfadado te sale caro.');
  const first = splitWins(list, d => (d.deathList[0]?.t ?? Infinity) < 480_000);
  add('first', 'Una muerte temprana decide tus partidas', 'Derrotas', 'Mueres antes del minuto 8', first[0], 'Llegas vivo al minuto 8', first[1], 'first', 
    'Si la diferencia es grande, tu fase de líneas pesa más que tu juego tardío.');
  const purse = splitWins(list, d => d.deathList.some(x => x.purse >= 1300));
  add('purse', 'Mueres con oro sin gastar', 'Derrotas', 'Alguna muerte con 1300+ de oro encima', purse[0], 'Ninguna', purse[1], 'purse',
    'El oro en el bolsillo no pelea. El valor es el del último minuto completo antes de morir.');
  const gave = splitWins(list, d => d.deathList.some(x => x.gave));
  add('objective', 'Tus muertes abren objetivos', 'Derrotas', 'Mueres y el rival toma un objetivo en 60 s', gave[0], 'No ocurre', gave[1], 'objective',
    'Dragón, Heraldo o Barón perdidos en el minuto siguiente a tu muerte.');

  const rank = { strong: 0, hint: 1, none: 2, nodata: 3 };
  return out.sort((x, y) => rank[x.strength] - rank[y.strength] || (y.sure ?? 0) - (x.sure ?? 0));
}

export function deathMap(list) {
  const zones = {};
  for (const d of list) for (const x of d.deathList) if (x.zone) zones[x.zone] = (zones[x.zone] ?? 0) + 1;
  return { // Las del lado rojo se reflejan para que tu base quede siempre abajo a la izquierda.
    points: list.flatMap(d => d.deathList.filter(x => x.zone).map(x => (d.team === 100 ? [x.x, x.y] : Object.values(mirror(x))))),
    zones: Object.entries(zones).sort((a, b) => b[1] - a[1]).map(([zone, n]) => ({ zone, n })),
  };
}
