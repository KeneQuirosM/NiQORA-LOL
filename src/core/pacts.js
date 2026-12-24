import { chained } from './patterns.js';

/** Cada pacto se comprueba solo, con los datos de la partida. No hay casillas que marcar ni forma de mentir. */
export const PACTS = {
  chain: { title: 'No morir dos veces en 2:30', check: d => chained(d).length === 0 },
  first: { title: 'Llegar vivo al minuto 8', check: d => (d.deathList[0]?.t ?? Infinity) >= 480_000 },
  purse: { title: 'No morir con 1300 de oro encima', check: d => !d.deathList.some(x => x.purse >= 1300) },
  objective: { title: 'No morir en el minuto previo a un objetivo rival', check: d => !d.deathList.some(x => x.gave) },
  stop: { title: 'Parar 15 minutos tras dos derrotas seguidas', check: d => !(d.session.lossesBefore >= 2 && d.session.gap < 900_000) },
};
export const GOAL = 5;

/** Normal: fallar resta uno. Extremo: fallar cualquiera de los tres devuelve todo a cero. */
export function progress(state, list) {
  const ids = (state?.ids ?? []).filter(id => PACTS[id]);
  if (!ids.length) return null;
  const games = list.filter(d => d.start >= state.since);
  let streak = 0, done = null;
  const log = games.map(d => {
    const broken = ids.filter(id => !PACTS[id].check(d));
    if (!broken.length) streak++; else streak = state.extreme ? 0 : Math.max(0, streak - 1);
    if (streak >= GOAL && !done) done = d.id;
    return { id: d.id, champion: d.champion, start: d.start, broken, streak };
  });
  return { ids, extreme: !!state.extreme, since: state.since, streak: Math.min(streak, GOAL), goal: GOAL, done, log };
}
