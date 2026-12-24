// Cliente de League (LCU). Solo lectura y solo dos rutas: NIQORA no elige, no banea y no acepta partidas.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { localGet } from './request.js';

const PATHS = { phase: '/lol-gameflow/v1/gameflow-phase', select: '/lol-champ-select/v1/session' };
const DIRS = ['C:\\Riot Games\\League of Legends', 'D:\\Riot Games\\League of Legends', 'E:\\Riot Games\\League of Legends', 'F:\\Riot Games\\League of Legends', '/Applications/League of Legends.app/Contents/LoL'];

export function parseLockfile(text) {
  const [, , port, password, protocol] = text.trim().split(':');
  return protocol === 'https' && +port ? { port: +port, password } : null;
}
async function findLock(dir) {
  for (const d of dir ? [dir] : DIRS) {
    const lock = await readFile(join(d, 'lockfile'), 'utf8').then(parseLockfile).catch(() => null);
    if (lock) return lock;
  }
  return null;
}

/** Se queda con campeones, roles y bloqueos. Cualquier nombre o identificador de jugador se descarta aquí. */
export function cleanSession(s) {
  const actions = (s.actions ?? []).flat();
  const locked = new Set(actions.filter(a => a.type === 'pick' && a.completed).map(a => a.actorCellId));
  const role = r => ({ top: 'TOP', jungle: 'JUNGLE', middle: 'MIDDLE', bottom: 'BOTTOM', utility: 'UTILITY' })[r?.toLowerCase()] ?? null;
  const me = s.myTeam?.find(p => p.cellId === s.localPlayerCellId);
  const team = l => (l ?? []).filter(p => p.championId > 0 && p.cellId !== s.localPlayerCellId && locked.has(p.cellId)).map(p => ({ key: p.championId, role: role(p.assignedPosition) }));
  return {
    role: role(me?.assignedPosition), picked: me && locked.has(me.cellId) ? me.championId : null,
    allies: team(s.myTeam), enemies: team(s.theirTeam),
    bans: [...new Set([...(s.bans?.myTeamBans ?? []), ...(s.bans?.theirTeamBans ?? []), ...actions.filter(a => a.type === 'ban' && a.completed).map(a => a.championId)])].filter(k => k > 0),
  };
}

export async function readChampSelect(dir, get = localGet) {
  const lock = await findLock(dir);
  if (!lock) return { client: false, select: null };
  const ask = p => get(lock.port, p, { auth: lock.password });
  try {
    const phase = await ask(PATHS.phase);
    if (phase !== 'ChampSelect') return { client: true, phase, select: null };
    return { client: true, phase, select: cleanSession(await ask(PATHS.select)) };
  } catch { return { client: false, select: null }; }
}
