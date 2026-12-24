// Estado y casos de uso. No sabe nada de HTTP.
import { EventEmitter } from 'node:events';
import { RiotClient, RiotError } from '../riot/client.js';
import { PLATFORMS } from '../riot/routing.js';
import { loadDragon } from '../riot/ddragon.js';
import { buildRoster, canonicalId, ROLES } from '../core/champions.js';
import { dossier, isPlayable, withSessions } from '../core/match.js';
import { autopsy } from '../core/autopsy.js';
import { train, PRIOR } from '../core/winprob.js';
import { buildGhost, liveGap, poolFor, race } from '../core/ghost.js';
import { patterns, deathMap } from '../core/patterns.js';
import { PACTS, progress } from '../core/pacts.js';
import { simulate } from '../core/draft.js';
import { demoMatches, DEMO_PUUID } from '../demo/generator.js';
import { readLive } from '../local/live.js';
import { readChampSelect } from '../local/lcu.js';

export class UserError extends Error { constructor(message, status = 400) { super(message); this.status = status; } }
/** El cliente de Riot copia el Riot ID con marcas invisibles de dirección de texto: con ellas, la API no encuentra al jugador. */
const clean = v => String(v ?? '').replace(/[\p{Cc}\p{Cf}]/gu, '').trim();
const GHOSTS = ['best', 'usual', 'ideal'];

export class App extends EventEmitter {
  constructor(store, { env = process.env, client, live = readLive, champSelect = readChampSelect, dragon = loadDragon } = {}) {
    super();
    Object.assign(this, { store, env, makeClient: client ?? (o => new RiotClient(o)), readLive: live, readSelect: champSelect, dragon,
      games: new Map(), list: [], sync: null, live: null, select: null, clientOpen: false });
  }

  async init() {
    this.settings = await this.store.read('settings', {});
    this.model = await this.store.read('model', { weights: PRIOR, adopted: false, n: 0 });
    this.pact = await this.store.read('pact', null);
    const dd = await this.dragon(this.store.dir);
    this.version = dd?.version ?? null;
    this.roster = buildRoster(dd?.champions);
    this.byKey = new Map([...this.roster.values()].filter(c => c.key).map(c => [c.key, c.id]));
    if (this.settings.demo) this.loadDemo(); else await this.loadGames();
    return this;
  }
  get key() { return this.settings.key || this.env.RIOT_API_KEY || ''; }
  get demo() { return !!this.settings.demo; }

  // ---- datos ----
  setGames(list, puuid) {
    this.games = new Map(); const out = [];
    for (const g of list) {
      if (!isPlayable(g?.match) || !g.timeline?.info?.frames?.length) continue;
      const d = dossier(g.match, g.timeline, puuid);
      if (!d) continue;
      d.champion = canonicalId(this.roster, d.champion);
      for (const c of Object.values(d.champions)) c.champion = canonicalId(this.roster, c.champion);
      this.games.set(d.id, g); out.push(d);
    }
    this.list = withSessions(out);
  }
  async loadGames() {
    const all = [];
    for (const id of await this.store.ids()) all.push(await this.store.loadGame(id));
    this.setGames(all.filter(Boolean), this.settings.player?.puuid);
  }
  loadDemo() {
    this.setGames(demoMatches(), DEMO_PUUID);
    this.demoPact = { ids: ['chain'], extreme: false, since: this.list.at(-9).start };
    this.demoModel = { weights: PRIOR, adopted: false, n: 0 };
    this.demoStart = Date.now();
  }
  get weights() { return (this.demo ? this.demoModel : this.model).weights; }
  game(id) { const d = this.list.find(x => x.id === id); if (!d) throw new UserError('Esa partida no está guardada.', 404); return d; }

  state() {
    const p = this.settings.player;
    return { demo: this.demo, hasKey: !!this.key, ready: this.demo || !!p, player: this.demo ? { name: 'Jugador de demostración' } : p ? { name: p.gameName, tag: p.tagLine } : null,
      platform: this.settings.platform ?? 'euw1', platforms: PLATFORMS, ranks: this.demo ? [] : this.settings.ranks ?? [], count: this.list.length, sync: this.sync, version: this.version,
      model: (({ adopted, n, lossTrained, lossPrior, reason }) => ({ adopted, n, lossTrained, lossPrior, reason }))(this.demo ? this.demoModel : this.model), lcuDir: this.settings.lcuDir ?? '' };
  }
  champions() { return [...this.roster.values()].map(({ id, name, roles, estimated }) => ({ id, name, roles, estimated: !!estimated })).sort((a, b) => a.name.localeCompare(b.name)); }

  async setDemo(on) {
    this.settings.demo = !!on; await this.store.write('settings', this.settings);
    if (on) this.loadDemo(); else await this.loadGames();
    this.emit('state');
  }

  async setup({ riotId, platform, key, lcuDir }) {
    if (!PLATFORMS[platform]) throw new UserError('Elige un servidor de la lista.');
    const id = clean(riotId), cut = id.lastIndexOf('#'), name = id.slice(0, cut).trim(), tag = id.slice(cut + 1).trim();
    if (cut < 1 || !name || !tag) throw new UserError('Escribe el Riot ID completo, con la almohadilla: Nombre#EUW.');
    const useKey = clean(key) || this.key;
    if (!useKey) throw new UserError('Falta la clave de Riot. Consíguela en developer.riotgames.com.');
    if (this.sync?.running) throw new UserError('Espera a que termine la descarga en curso.', 409);
    const account = await this.makeClient({ key: useKey, platform }).account(name, tag).catch(e => {
      throw e.status === 404 ? new UserError(`La clave funciona, pero Riot no encuentra a ${name}#${tag}. Escríbelo a mano tal como aparece en el cliente.`) : e;
    });
    const same = this.settings.player?.puuid === account.puuid;
    if (!same) { await this.store.wipe(); this.model = { weights: PRIOR, adopted: false, n: 0 }; this.pact = null; }
    this.settings = { ...(same && this.settings), demo: false, platform, key: clean(key) || this.settings.key, lcuDir: clean(lcuDir),
      player: { puuid: account.puuid, gameName: account.gameName ?? name, tagLine: account.tagLine ?? tag } };
    await this.store.write('settings', this.settings);
    await this.loadGames();
    this.emit('state');
    this.startSync();
  }

  startSync() {
    if (this.demo) throw new UserError('En la demostración no hay nada que descargar.');
    if (!this.settings.player || !this.key) throw new UserError('Configura primero tu Riot ID y tu clave.');
    if (this.sync?.running) return;
    this.sync = { running: true, done: 0, total: 0 };
    this.emit('state');
    this.runSync().then(() => { this.sync = { running: false, at: Date.now() }; },
      e => { this.sync = { running: false, error: e instanceof RiotError ? e.message : 'La descarga falló por un error interno.' }; if (!(e instanceof RiotError)) console.error(e); })
      .finally(async () => { if (!this.demo) await this.loadGames(); this.emit('state'); });
  }
  async runSync() {
    const c = this.makeClient({ key: this.key, platform: this.settings.platform }), { puuid } = this.settings.player;
    const have = new Set([...await this.store.ids(), ...(this.settings.skip ?? [])]);
    const ids = (await c.matchIds(puuid)).filter(id => !have.has(id));
    this.sync.total = ids.length; this.emit('state');
    // Rango y maestrías son un extra: si fallan, se conserva lo anterior y las partidas se descargan igual.
    const [ranks, mastery] = await Promise.all([c.ranks(puuid), c.mastery(puuid)].map(p => p.catch(() => null)));
    const skip = [...(this.settings.skip ?? [])];
    if (ranks) this.settings.ranks = ranks.map(({ queueType, tier, rank, leaguePoints, wins, losses }) => ({ queueType, tier, rank, leaguePoints, wins, losses }));
    if (mastery) this.settings.mastery = mastery.map(({ championId, championPoints }) => [championId, championPoints]);
    for (const id of ids) {
      const match = await c.match(id);
      // ARAM, Arena y remakes no se analizan: se apunta el id para no volver a pedirlo.
      if (isPlayable(match)) await this.store.saveGame(id, { match, timeline: await c.timeline(id) }); else skip.push(id);
      this.sync.done++; this.emit('state');
    }
    this.settings.skip = skip.slice(-300);
    await this.store.write('settings', this.settings);
  }

  // ---- vistas ----
  matches() { return this.list.map(({ id, start, duration, champion, role, win, kills, deaths, assists, queue }) => ({ id, start, duration, champion, role, win, kills, deaths, assists, queue })).reverse(); }

  ghost(d, mode) {
    if (!GHOSTS.includes(mode)) throw new UserError('Ese fantasma no existe.');
    const pool = poolFor(this.list, { champion: d.champion, role: d.role, exclude: d.id });
    const g = buildGhost(pool.games, mode, d.team);
    return g && { ...g, basis: pool.basis };
  }
  race(id, mode = 'best') {
    const d = this.game(id), g = this.ghost(d, mode);
    return { match: d, ghost: g, ...(g ? race(d.track, g, d.duration) : { splits: [] }) };
  }
  autopsy(id, without = []) { const d = this.game(id); return { match: d, ...autopsy(d, this.games.get(id).timeline, this.weights, without) }; }
  patterns() { return { n: this.list.length, patterns: patterns(this.list), map: deathMap(this.list) }; }

  pacts() { return { all: Object.entries(PACTS).map(([id, p]) => ({ id, title: p.title })), active: progress(this.demo ? this.demoPact : this.pact, this.list) }; }
  async setPact({ ids, extreme }) {
    const list = [...new Set(Array.isArray(ids) ? ids : [])].filter(id => PACTS[id]);
    if (list.length > 3) throw new UserError('Tres pactos como máximo. Con más, no cumples ninguno.');
    if (extreme && list.length !== 3) throw new UserError('El modo extremo exige tres pactos a la vez.');
    const pact = list.length ? { ids: list, extreme: !!extreme, since: Date.now() } : null;
    if (this.demo) this.demoPact = pact; else { this.pact = pact; await this.store.write('pact', pact); }
    return this.pacts();
  }

  history() {
    const h = {};
    for (const d of this.list) { const c = h[d.champion] ??= { n: 0, w: 0, mastery: 0, role: d.role }; c.n++; if (d.win) c.w++; }
    if (!this.demo) for (const [key, points] of this.settings.mastery ?? []) { const id = this.byKey.get(key); if (id) (h[id] ??= { n: 0, w: 0 }).mastery = points; }
    return h;
  }
  draft({ allies, enemies, bans, role, onlyPool }) {
    if (!ROLES.includes(role)) throw new UserError('Elige tu rol para simular el draft.');
    const clean = (l, max) => (Array.isArray(l) ? l : []).slice(0, max).filter(p => this.roster.has(p?.id)).map(p => ({ id: p.id, role: ROLES.includes(p.role) ? p.role : null }));
    const wins = this.list.filter(d => d.win).length;
    return simulate(this.roster, { allies: clean(allies, 4), enemies: clean(enemies, 5), bans: (Array.isArray(bans) ? bans : []).slice(0, 10).filter(b => this.roster.has(b)), role,
      history: this.history(), baseline: (wins + 10) / (this.list.length + 20), onlyPool: onlyPool !== false });
  }

  async trainModel() {
    const r = train(this.list.map(d => { const g = this.games.get(d.id); return { timeline: g.timeline, blueWin: g.match.info.participants.find(p => p.teamId === 100).win }; }));
    if (r.reason === 'few') throw new UserError(`Hacen falta al menos 20 partidas para calibrar. Tienes ${r.n}.`);
    if (this.demo) this.demoModel = r; else { this.model = r; await this.store.write('model', r); }
    this.emit('state');
    return this.state().model;
  }
  async wipe() {
    if (this.sync?.running) throw new UserError('Espera a que termine la descarga en curso.', 409);
    await this.store.wipe(); this.settings = {}; this.model = { weights: PRIOR, adopted: false, n: 0 }; this.pact = null; this.sync = null; this.setGames([], null); this.emit('state');
  }

  // ---- en vivo ----
  async tick() {
    const now = this.demo ? this.demoLive() : await this.readLive();
    let live = null;
    if (now) {
      const champion = canonicalId(this.roster, now.me.champion);
      const pool = poolFor(this.list, { champion, role: now.me.role, exclude: now.exclude });
      const g = buildGhost(pool.games, this.settings.ghost ?? 'best');
      live = { t: now.t, me: { ...now.me, champion }, mode: this.settings.ghost ?? 'best', basis: pool.basis, gap: g ? liveGap(now.me, g, now.t) : null };
    }
    if (live || this.live) { this.live = live; this.emit('live', live); }
    if (this.demo) return;
    const { client, select } = await this.readSelect(this.settings.lcuDir);
    const sel = select && { role: select.role, picked: this.byKey.get(select.picked) ?? null, bans: select.bans.map(k => this.byKey.get(k)).filter(Boolean),
      allies: select.allies.map(p => ({ id: this.byKey.get(p.key), role: p.role })).filter(p => p.id), enemies: select.enemies.map(p => ({ id: this.byKey.get(p.key), role: p.role })).filter(p => p.id) };
    if (client !== this.clientOpen || JSON.stringify(sel) !== JSON.stringify(this.select)) { this.clientOpen = client; this.select = sel; this.emit('select', { client, select: sel }); }
  }
  /** Repite la última partida de demostración a 12x. */
  demoLive() {
    const d = this.list.at(-1), t = ((Date.now() - this.demoStart) * 12) % d.duration, f = d.track[Math.floor(t / 60_000)];
    return { t, exclude: d.id, me: { champion: d.champion, role: d.role, level: f.level, cs: f.cs, kills: f.kills, deaths: f.deaths, assists: f.assists, dead: false } };
  }
  async setGhost(mode) { if (!GHOSTS.includes(mode)) throw new UserError('Ese fantasma no existe.'); this.settings.ghost = mode; await this.store.write('settings', this.settings); }
}
