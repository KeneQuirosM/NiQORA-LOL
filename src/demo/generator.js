// Partidas inventadas con el esquema exacto de match-v5, para probar NIQORA sin clave.
// El jugador de demostración tiene defectos a propósito: encadena muertes y se cansa en sesiones largas.
import { BASE, ROLES } from '../core/champions.js';
import { rng } from '../core/draft.js';

export const DEMO_PUUID = 'demo-player';
const POOL = ['Ahri', 'Ahri', 'Ahri', 'Orianna', 'Orianna', 'Syndra', 'Viktor'];
const HOME = { TOP: [1700, 12400], MIDDLE: [7000, 7000], BOTTOM: [12300, 1800], UTILITY: [11900, 1900], JUNGLE: [4800, 6800] };
const POI = [[4900, 10400], [9900, 4400], [7400, 7400], [5900, 8800], [9000, 6000], [10600, 7600], [7800, 10900], [3900, 7900]];
const CSM = { TOP: 7, MIDDLE: 7.4, BOTTOM: 7.6, JUNGLE: 5.8, UTILITY: 1.1 };

export function demoMatches(count = 42, now = Date.now(), seed = 2026) {
  const r = rng(seed), pick = a => a[Math.floor(r() * a.length)];
  const plan = []; // sesiones de 1 a 6 partidas en días sucesivos
  while (plan.length < count) { const n = 1 + Math.floor(r() * 6); for (let i = 0; i < n && plan.length < count; i++) plan.push(i); }
  const days = plan.filter(i => i === 0).length;
  let clock = now - days * 86_400_000, prevWin = true;
  return plan.map((pos, g) => {
    if (pos === 0 && g) clock = Math.max(clock + 6 * 3_600_000, now - (days - plan.slice(0, g + 1).filter(i => i === 0).length + 1) * 86_400_000);
    else clock += (prevWin ? 14 : 5) * 60_000;
    const out = one(g, clock, pos, r, pick);
    clock = out.match.info.gameEndTimestamp; prevWin = out.match.info.participants.find(p => p.puuid === DEMO_PUUID).win;
    return out;
  });
}

function one(g, start, tired, r, pick) {
  const meTeam = r() < 0.5 ? 100 : 200, used = new Set(), mine = pick(POOL); used.add(mine);
  const P = [];
  for (const team of [100, 200]) for (const role of ROLES) {
    const me = team === meTeam && role === 'MIDDLE';
    let champ = mine;
    if (!me) do champ = pick([...BASE.values()].filter(c => c.roles[0] === role)).id; while (used.has(champ));
    used.add(champ);
    P.push({ participantId: P.length + 1, puuid: me ? DEMO_PUUID : `demo-${g}-${P.length}`, teamId: team, teamPosition: role, championName: champ, championId: 0,
      kills: 0, deaths: 0, assists: 0, me, gold: 500, purse: 500, xp: 0, cs: 0, jg: 0, pos: team === 100 ? [600, 600] : [14200, 14200], dead: 0, skill: 0.9 + r() * 0.2 });
  }
  const me = P.find(p => p.me);
  me.skill = 1.09 - (tired >= 3 ? 0.17 : tired * 0.015) + (r() - 0.5) * 0.12;
  const len = 24 + Math.floor(r() * 13), frames = [], towers = { 100: 0, 200: 0 }, drakes = { 100: 0, 200: 0 };
  let tilt = 0, soul = false, nextDrake = 6, nextBaron = 22;
  const jitter = (x, s) => Math.max(300, Math.min(14500, x + (r() - 0.5) * s));
  const place = p => {
    if (p.dead) return p.teamId === 100 ? [600, 600] : [14200, 14200];
    return null;
  };
  for (let m = 0; m <= len; m++) {
    const events = [], T = m * 60_000, when = () => T - 59_000 + Math.floor(r() * 58_000);
    const total = t => P.filter(p => p.teamId === t).reduce((s, p) => s + p.gold * p.skill, 0);
    const edge = Math.max(0.2, Math.min(0.8, 0.5 + ((total(100) - total(200)) / (total(100) + total(200))) * 2.6 + (r() - 0.5) * 0.2));
    if (m >= 1) for (const p of P) {
      p.dead = 0;
      const grow = p.skill * (0.85 + r() * 0.3), jungle = p.teamPosition === 'JUNGLE';
      const cs = m < 2 ? 0 : CSM[p.teamPosition] * grow * (m > 18 ? 0.85 : 1);
      if (jungle) p.jg += cs; else { p.cs += cs * 0.95; p.jg += m > 14 ? cs * 0.05 : 0; }
      const gold = m < 2 ? 40 : 122 + cs * 21 * grow + (p.teamPosition === 'UTILITY' ? 85 : 0);
      p.gold += gold; p.purse += gold; p.xp += (p.teamPosition === 'UTILITY' ? 330 : 455) * grow * (m < 2 ? 0.3 : 1);
      if (p.purse > 1100 + r() * 1300) p.purse *= 0.08;
    }
    const kill = (t, victim, forced) => {
      const foes = P.filter(p => p.teamId !== victim.teamId), killer = pick(foes);
      const helpers = foes.filter(p => p !== killer && r() < 0.35);
      const spot = forced ?? (m < 14 && r() < 0.7 ? HOME[victim.teamPosition] : pick(POI));
      const [x, y] = [jitter(spot[0], 1500), jitter(spot[1], 1500)].map(Math.round);
      events.push({ type: 'CHAMPION_KILL', timestamp: t, killerId: killer.participantId, victimId: victim.participantId, assistingParticipantIds: helpers.map(h => h.participantId), bounty: 300, shutdownBounty: r() < 0.12 ? 350 : 0, position: { x, y } });
      killer.kills++; killer.gold += 300; killer.purse += 300; victim.deaths++; victim.dead = 1;
      helpers.forEach(h => { h.assists++; h.gold += 75; h.purse += 75; });
    };
    if (m >= 3) {
      const n = (r() < 0.55 ? 1 : 0) + (m > 14 && r() < 0.45 ? 2 : 0) + (m > 20 && r() < 0.25 ? 2 : 0);
      for (let i = 0; i < n; i++) { const c = P.filter(p => p.teamId === (r() < edge ? 200 : 100) && !p.me && !p.dead); if (c.length) kill(when(), pick(c)); }
      const risk = (0.11 + (tired >= 3 ? 0.05 : 0)) + (tilt > 0 ? 0.3 : 0); tilt--;
      if (r() < risk) { kill(when(), me); tilt = 2; }
    }
    const hit = (type, team, extra) => events.push({ type: 'ELITE_MONSTER_KILL', timestamp: when(), monsterType: type, killerTeamId: team, killerId: P.find(p => p.teamId === team && p.teamPosition === 'JUNGLE').participantId, position: { x: 9866, y: 4414 }, ...extra });
    const winner = () => (r() < edge - (me.dead ? (meTeam === 100 ? 0.2 : -0.2) : 0) ? 100 : 200);
    if (m === nextDrake && !soul) { const t = winner(); drakes[t]++; hit('DRAGON', t, { monsterSubType: pick(['FIRE_DRAGON', 'WATER_DRAGON', 'AIR_DRAGON', 'EARTH_DRAGON', 'HEXTECH_DRAGON']) }); nextDrake += 6; if (drakes[t] === 4) { soul = true; events.push({ type: 'DRAGON_SOUL_GIVEN', timestamp: T, teamId: t, name: 'Mountain' }); } }
    if (m === 15) hit('RIFTHERALD', winner());
    if (m === nextBaron) { const t = winner(); hit('BARON_NASHOR', t); P.filter(p => p.teamId === t).forEach(p => { p.gold += 300; p.purse += 300; }); nextBaron += 7; }
    if (m > 9 && r() < 0.34) { const t = r() < edge ? 100 : 200; if (towers[t] < 10) { towers[t]++; events.push({ type: 'BUILDING_KILL', timestamp: when(), teamId: t === 100 ? 200 : 100, buildingType: 'TOWER_BUILDING', laneType: pick(['TOP_LANE', 'MID_LANE', 'BOT_LANE']), killerId: 0, position: { x: 0, y: 0 } }); P.filter(p => p.teamId === t).forEach(p => { p.gold += 100; p.purse += 100; }); } }
    events.sort((a, b) => a.timestamp - b.timestamp);
    for (const p of P) {
      const flip = p.teamId === 200, roam = r() < (m < 14 ? 0.18 : 0.6), h = roam ? pick(POI) : HOME[p.teamPosition];
      const spread = p.teamPosition === 'JUNGLE' ? 5200 : roam ? 1800 : 900;
      let target = place(p) ?? (m === 0 ? p.pos : r() < 0.07 ? (flip ? [14200, 14200] : [600, 600]) : [jitter(h[0] - (flip ? -350 : 350), spread), jitter(h[1] - (flip ? -350 : 350), spread)]);
      if (p.teamPosition === 'JUNGLE' && flip && !p.dead && m) target = [14870 - target[1], 14870 - target[0]];
      p.pos = target.map(Math.round);
    }
    frames.push({ timestamp: T, events, participantFrames: Object.fromEntries(P.map(p => [p.participantId, { participantId: p.participantId, totalGold: Math.round(p.gold), currentGold: Math.round(p.purse),
      minionsKilled: Math.floor(p.cs), jungleMinionsKilled: Math.floor(p.jg), level: Math.min(18, 1 + Math.floor(Math.pow(p.xp / 280, 0.72))), xp: Math.round(p.xp), position: { x: p.pos[0], y: p.pos[1] } }])) });
  }
  const g2 = t => P.filter(p => p.teamId === t).reduce((s, p) => s + p.gold, 0) + drakes[t] * 500 + towers[t] * 250;
  const blueWin = r() < 1 / (1 + Math.exp(-((g2(100) - g2(200)) / g2(100)) * 26));
  const id = `DEMO_${String(g + 1).padStart(4, '0')}`, dur = len * 60;
  const match = { metadata: { matchId: id, participants: P.map(p => p.puuid) }, info: { mapId: 11, queueId: 420, gameCreation: start - 60_000, gameStartTimestamp: start, gameEndTimestamp: start + dur * 1000, gameDuration: dur,
    participants: P.map(p => ({ participantId: p.participantId, puuid: p.puuid, teamId: p.teamId, teamPosition: p.teamPosition, championName: p.championName, kills: p.kills, deaths: p.deaths, assists: p.assists, win: (p.teamId === 100) === blueWin, gameEndedInEarlySurrender: false })) } };
  return { match, timeline: { metadata: { matchId: id }, info: { frameInterval: 60_000, frames } } };
}
