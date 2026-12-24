// Live Client Data API (puerto 2999). Solo se conserva TU fila: ni compañeros ni rivales salen de este archivo.
import { localGet } from './request.js';

export function ownRow(name, players) {
  const p = players.find(x => (x.riotId ?? x.summonerName) === name || x.summonerName === name);
  if (!p) return null;
  const champion = (p.rawChampionName ?? '').replace('game_character_displayname_', '') || p.championName;
  return { champion, role: p.position && p.position !== 'NONE' ? p.position : null, level: p.level, dead: !!p.isDead,
    cs: p.scores.creepScore, kills: p.scores.kills, deaths: p.scores.deaths, assists: p.scores.assists };
}
export async function readLive(get = path => localGet(2999, path)) {
  try {
    const stats = await get('/liveclientdata/gamestats');
    if (stats.mapNumber !== 11) return null;
    const [name, players] = await Promise.all([get('/liveclientdata/activeplayername'), get('/liveclientdata/playerlist')]);
    const me = ownRow(name, players);
    return me && { t: Math.round(stats.gameTime * 1000), me };
  } catch { return null; } // sin partida el puerto está cerrado: es lo normal
}
