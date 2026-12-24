import { gameStates, predict, PRIOR } from './winprob.js';

const MONSTER = { DRAGON: 'dragón', BARON_NASHOR: 'Barón', RIFTHERALD: 'Heraldo', HORDE: 'larvas del vacío', ATAKHAN: 'Atakhan' };
const TOWER_GOLD = 500;

/** Oro directo que un asesinato entrega al equipo que lo consigue. */
const killGold = e => (e.bounty ?? 300) + (e.shutdownBounty ?? 0) + (e.assistingParticipantIds?.length ? 150 : 0);

/** Estados con ciertas muertes borradas. Solo se quita el oro directo: la bola de nieve posterior no se inventa. */
export function erase(states, deaths) {
  return states.map(s => {
    const c = { ...s };
    for (const d of deaths) if (d.t <= s.t) c[d.victimTeam === 100 ? 'goldR' : 'goldB'] -= d.gold;
    return c;
  });
}

export function autopsy(dos, timeline, weights = PRIOR, without = []) {
  const events = timeline.info.frames.flatMap(f => f.events ?? []);
  const mine = p => (dos.team === 100 ? p : 1 - p);
  const states = gameStates(timeline);
  const curve = st => st.map(s => ({ t: s.t, p: mine(predict(s, weights)) }));
  const series = curve(states);
  const name = pid => dos.champions[pid]?.champion ?? 'Súbditos';
  const teamOf = pid => dos.champions[pid]?.team;

  const deaths = events.filter(e => e.type === 'CHAMPION_KILL' && e.victimId === dos.participantId)
    .map((e, i) => ({ i, ...dos.deathList[i], victimTeam: dos.team, gold: killGold(e), by: name(e.killerId), with: e.assistingParticipantIds?.length ?? 0 }));
  for (const d of deaths) {
    const k = states.findIndex(s => s.t >= d.t);
    const at = k < 0 ? states.length - 1 : k;
    d.cost = mine(predict(erase([states[at]], [{ ...d, t: 0 }])[0], weights)) - series[at].p;
  }

  const describe = e => {
    if (e.type === 'CHAMPION_KILL') return { text: `${name(e.killerId)} mata a ${name(e.victimId)}`, team: teamOf(e.victimId) === 100 ? 200 : 100,
      me: [e.killerId, e.victimId, ...(e.assistingParticipantIds ?? [])].includes(dos.participantId), w: killGold(e) };
    if (e.type === 'ELITE_MONSTER_KILL') return { text: `${e.monsterType === 'HORDE' ? 'Caen' : 'Cae'} ${MONSTER[e.monsterType] ?? e.monsterType}`, team: e.killerTeamId, me: e.killerId === dos.participantId,
      w: { BARON_NASHOR: 1500, DRAGON: 700 }[e.monsterType] ?? 400 };
    if (e.type === 'BUILDING_KILL') return { text: e.buildingType === 'INHIBITOR_BUILDING' ? 'Cae un inhibidor' : 'Cae una torre',
      team: e.teamId === 100 ? 200 : 100, me: e.killerId === dos.participantId, w: TOWER_GOLD };
  };

  const swings = series.slice(1).map((s, i) => ({ from: series[i].t, to: s.t, before: series[i].p, after: s.p, delta: s.p - series[i].p })).filter(s => s.from >= 120_000)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 3).filter(s => Math.abs(s.delta) >= 0.03)
    .map(s => ({ ...s, events: events.filter(e => e.timestamp > s.from && e.timestamp <= s.to)
      .map(e => ({ t: e.timestamp, ...describe(e) })).filter(e => e.text)
      .map(({ team, ...e }) => ({ ...e, ours: team === dos.team })).sort((a, b) => b.w - a.w).slice(0, 5).sort((a, b) => a.t - b.t) }))
    .sort((a, b) => a.from - b.from);

  // Punto de no retorno: último instante en que el equipo que perdió aún tenía al menos un 40 %.
  const loser = p => (dos.win ? 1 - p : p);
  let last = -1;
  series.forEach((s, i) => { if (s.t >= 180_000 && loser(s.p) >= 0.4) last = i; });
  const decided = last >= 0 && last < series.length - 1 ? series[last + 1].t : null;
  const peak = series.filter(s => s.t >= 180_000).reduce((a, b) => (loser(b.p) > loser(a.p) ? b : a));

  const removed = deaths.filter(d => without.includes(d.i));
  return { series, alt: removed.length ? curve(erase(states, removed)) : null, deaths, swings, decided, peak };
}
