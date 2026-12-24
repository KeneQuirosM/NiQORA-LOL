// Modelo de probabilidad de victoria. Regresión logística sin término independiente:
// intercambiar los equipos da exactamente la probabilidad complementaria.
export const FEATURES = ['gold', 'xp', 'towers', 'inhibs', 'dragons', 'soul', 'baron', 'elder'];
/** Pesos de partida elegidos a mano. `train` los ajusta con tus partidas y solo los cambia si predicen mejor. */
export const PRIOR = [8, 4, 0.08, 0.35, 0.12, 0.8, 0.7, 1.3];
const BUFF_MS = { baron: 180_000, elder: 150_000 };

export const sigmoid = z => 1 / (1 + Math.exp(-z));

/** Un estado del juego por minuto, siempre azul (100) menos rojo (200). */
export function gameStates(timeline) {
  const c = { towers: 0, inhibs: 0, dragons: 0, soul: 0 };
  const buff = { baron: { team: 0, until: 0 }, elder: { team: 0, until: 0 } };
  const sign = team => (team === 100 ? 1 : -1);
  return timeline.info.frames.map(frame => {
    for (const e of frame.events ?? []) {
      if (e.type === 'BUILDING_KILL') { // teamId = equipo que pierde el edificio
        if (e.buildingType === 'TOWER_BUILDING') c.towers -= sign(e.teamId);
        else if (e.buildingType === 'INHIBITOR_BUILDING') c.inhibs -= sign(e.teamId);
      } else if (e.type === 'ELITE_MONSTER_KILL' && (e.killerTeamId === 100 || e.killerTeamId === 200)) {
        if (e.monsterSubType === 'ELDER_DRAGON') buff.elder = { team: e.killerTeamId, until: e.timestamp + BUFF_MS.elder };
        else if (e.monsterType === 'DRAGON') c.dragons += sign(e.killerTeamId);
        else if (e.monsterType === 'BARON_NASHOR') buff.baron = { team: e.killerTeamId, until: e.timestamp + BUFF_MS.baron };
      } else if (e.type === 'DRAGON_SOUL_GIVEN' && (e.teamId === 100 || e.teamId === 200)) c.soul = sign(e.teamId);
    }
    const s = { t: frame.timestamp, goldB: 0, goldR: 0, xpB: 0, xpR: 0, ...c };
    for (const p of Object.values(frame.participantFrames)) {
      const blue = p.participantId <= 5;
      s[blue ? 'goldB' : 'goldR'] += p.totalGold;
      s[blue ? 'xpB' : 'xpR'] += p.xp;
    }
    for (const k of ['baron', 'elder']) s[k] = buff[k].until > s.t ? sign(buff[k].team) : 0;
    return s;
  });
}

export function featurize(s) {
  const damp = Math.min(1, 0.5 + s.t / 60_000 / 30); // una ventaja temprana dice menos que una tardía
  // Suelo: en los primeros minutos casi no hay oro ni experiencia y una diferencia mínima parecería enorme.
  const rel = (a, b) => (a - b) / Math.max(8000, (a + b) / 2);
  return [rel(s.goldB, s.goldR) * damp, rel(s.xpB, s.xpR) * damp, s.towers, s.inhibs, s.dragons, s.soul, s.baron, s.elder];
}

export const predict = (state, w = PRIOR) => sigmoid(featurize(state).reduce((z, x, i) => z + x * w[i], 0));

const rowsOf = g => gameStates(g.timeline).filter(s => s.t >= 300_000).map(s => featurize(s));

/** MAP: el prior actúa como ancla, así pocas partidas no pueden disparar los pesos. */
function fit(games, { lambda = 4, steps = 400 } = {}) {
  const w = [...PRIOR];
  // Cada peso avanza en la escala de su prior para que oro (8) y torres (0,08) aprendan a la vez.
  const scale = PRIOR.map(p => p * p);
  for (let k = 0; k < steps; k++) {
    const g = w.map((wi, i) => (lambda * (wi - PRIOR[i])) / scale[i]);
    for (const { rows, y } of games) for (const x of rows) {
      const err = (sigmoid(x.reduce((z, xi, i) => z + xi * w[i], 0)) - y) / rows.length;
      for (let i = 0; i < w.length; i++) g[i] += err * x[i];
    }
    for (let i = 0; i < w.length; i++) w[i] = Math.max(0, w[i] - (0.1 * scale[i] * g[i]) / (lambda + games.length));
  }
  return w;
}
const logLoss = (games, w) => games.reduce((sum, { rows, y }) => sum + rows.reduce((s, x) => {
  const p = Math.min(0.999, Math.max(0.001, sigmoid(x.reduce((z, xi, i) => z + xi * w[i], 0))));
  return s - (y ? Math.log(p) : Math.log(1 - p));
}, 0) / rows.length, 0) / games.length;

/** Validación cruzada por partida: nunca se evalúa una partida con un modelo que ya la vio. */
export function train(raw, folds = 5) {
  const games = raw.map(g => ({ rows: rowsOf(g), y: g.blueWin ? 1 : 0 })).filter(g => g.rows.length);
  if (games.length < 20) return { weights: PRIOR, adopted: false, n: games.length, reason: 'few' };
  let mine = 0, prior = 0;
  for (let f = 0; f < folds; f++) {
    const test = games.filter((_, i) => i % folds === f);
    const w = fit(games.filter((_, i) => i % folds !== f));
    mine += logLoss(test, w) * test.length; prior += logLoss(test, PRIOR) * test.length;
  }
  mine /= games.length; prior /= games.length;
  const adopted = mine < prior;
  return { weights: adopted ? fit(games) : PRIOR, adopted, n: games.length, lossTrained: mine, lossPrior: prior };
}
