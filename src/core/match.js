// De match-v5 a "expediente": lo que NIQORA necesita saber de tu partida.
// De los otros nueve jugadores solo se conserva el campeón, nunca su Riot ID.
export const MAP_SIZE = 14870;

export function zoneOf({ x, y }, team) {
  const own = (x + y < MAP_SIZE) === (team === 100);
  if ((x < 3300 && y < 3300) || (x > 11500 && y > 11500)) return own ? 'tu base' : 'la base enemiga';
  if (x < 2300 || y > 12600) return 'el carril de top';
  if (y < 2300 || x > 12600) return 'el carril de bot';
  if (Math.abs(x - y) < 1300) return 'el carril de mid';
  if (Math.abs(x + y - MAP_SIZE) < 2200) return 'el río';
  return own ? 'tu jungla' : 'la jungla enemiga';
}

export const isPlayable = m => m?.info?.mapId === 11 && m.info.participants?.length === 10
  && !m.info.participants.some(p => p.gameEndedInEarlySurrender) && m.info.gameDuration >= 900;

/** Cambia de lado sin cruzar los carriles: refleja sobre la diagonal del río, así top sigue siendo top. */
export const mirror = ({ x, y }) => ({ x: MAP_SIZE - y, y: MAP_SIZE - x });

/** Último fotograma en o antes de ms. */
export const frameAt = (list, ms) => { let r = list[0]; for (const f of list) { if (f.t > ms) break; r = f; } return r; };

export function dossier(match, timeline, puuid) {
  const info = match.info;
  const me = info.participants.find(p => p.puuid === puuid);
  if (!me) return null;
  const id = me.participantId, team = me.teamId;
  const events = timeline.info.frames.flatMap(f => f.events ?? []);

  let kills = 0, deaths = 0, assists = 0, ei = 0;
  const track = timeline.info.frames.map(f => {
    for (; ei < events.length && events[ei].timestamp <= f.timestamp; ei++) {
      const e = events[ei];
      if (e.type !== 'CHAMPION_KILL') continue;
      if (e.killerId === id) kills++;
      if (e.victimId === id) deaths++;
      if (e.assistingParticipantIds?.includes(id)) assists++;
    }
    const p = f.participantFrames[id];
    return {
      t: f.timestamp, cs: p.minionsKilled + p.jungleMinionsKilled, level: p.level, gold: p.totalGold, purse: p.currentGold,
      x: p.position?.x ?? 0, y: p.position?.y ?? 0, kills, deaths, assists,
    };
  });

  const lost = events.filter(e => e.type === 'ELITE_MONSTER_KILL' && ['DRAGON', 'BARON_NASHOR', 'RIFTHERALD'].includes(e.monsterType)
    && e.killerTeamId && e.killerTeamId !== team);
  const deathList = events.filter(e => e.type === 'CHAMPION_KILL' && e.victimId === id).map(e => ({
    t: e.timestamp, x: e.position?.x ?? 0, y: e.position?.y ?? 0,
    zone: e.position ? zoneOf(e.position, team) : null,
    purse: frameAt(track, e.timestamp).purse,
    // ¿Cayó un objetivo para el rival en el minuto siguiente?
    gave: lost.find(o => o.timestamp >= e.timestamp && o.timestamp - e.timestamp <= 60_000)?.monsterType ?? null,
  }));

  const start = info.gameStartTimestamp ?? info.gameCreation;
  return {
    id: match.metadata.matchId, start, end: info.gameEndTimestamp ?? start + info.gameDuration * 1000,
    duration: info.gameDuration * 1000, queue: info.queueId, champion: me.championName, role: me.teamPosition || null,
    team, participantId: id, win: me.win, kills: me.kills, deaths: me.deaths, assists: me.assists, track, deathList,
    champions: Object.fromEntries(info.participants.map(p => [p.participantId, { champion: p.championName, team: p.teamId, role: p.teamPosition }])),
  };
}

/** Marca sesiones: más de una hora sin jugar abre una nueva. Devuelve de antigua a reciente. */
export function withSessions(list) {
  const sorted = [...list].sort((a, b) => a.start - b.start);
  let index = 0, streak = 0;
  return sorted.map((d, i) => {
    const prev = sorted[i - 1];
    const gap = prev ? d.start - prev.end : Infinity;
    if (gap > 3_600_000) { index = 0; streak = 0; }
    const out = { ...d, session: { index: ++index, gap, lossesBefore: streak } };
    streak = d.win ? 0 : streak + 1;
    return out;
  });
}
