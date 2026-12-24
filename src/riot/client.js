import { Limiter } from './limiter.js';
import { regionOf, accountRegionOf } from './routing.js';

export class RiotError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const EXPLAIN = {
  400: 'Riot no entendió la petición. Revisa el Riot ID y el servidor.',
  401: 'Riot rechazó la clave. Las de desarrollo caducan cada 24 horas: genera otra y pégala en Ajustes.',
  403: 'Riot rechazó la clave. Las de desarrollo caducan cada 24 horas: genera otra y pégala en Ajustes.',
  404: 'Riot no encontró ese jugador o partida.',
  429: 'Has llegado al límite de peticiones de tu clave. Espera un par de minutos.',
};

export class RiotClient {
  constructor({ key, platform, fetch: f = globalThis.fetch, limiter = new Limiter(), sleep = ms => new Promise(r => setTimeout(r, ms)) }) {
    Object.assign(this, { key, platform, fetch: f, limiter, sleep });
  }
  async get(host, method, path) {
    const app = `app:${host}`, meth = `${host}:${method}`;
    for (let attempt = 0; ; attempt++) {
      await this.limiter.take(app, meth);
      let res;
      try {
        res = await this.fetch(`https://${host}.api.riotgames.com${path}`, { headers: { 'X-Riot-Token': this.key }, signal: AbortSignal.timeout(15_000) });
      } catch {
        if (attempt < 2) { await this.sleep(1000 * 2 ** attempt); continue; }
        throw new RiotError(0, 'No hay conexión con los servidores de Riot.');
      }
      this.limiter.learn(app, meth, res.headers);
      if (res.ok) return res.json();
      await res.body?.cancel?.();
      if (res.status === 429 && attempt < 4) {
        const wait = Number(res.headers.get('retry-after')) || 2 ** attempt;
        this.limiter.pause(res.headers.get('x-rate-limit-type') === 'application' ? app : meth, wait);
        continue;
      }
      if (res.status >= 500 && attempt < 3) { await this.sleep(1000 * 2 ** attempt); continue; }
      throw new RiotError(res.status, EXPLAIN[res.status] ?? `Riot respondió con un error ${res.status}. Suele ser temporal.`);
    }
  }
  account(name, tag) {
    return this.get(accountRegionOf(this.platform), 'account', `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(name)}/${encodeURIComponent(tag)}`);
  }
  matchIds(puuid, count = 40) { return this.get(regionOf(this.platform), 'ids', `/lol/match/v5/matches/by-puuid/${encodeURIComponent(puuid)}/ids?start=0&count=${count}`); }
  match(id) { return this.get(regionOf(this.platform), 'match', `/lol/match/v5/matches/${encodeURIComponent(id)}`); }
  timeline(id) { return this.get(regionOf(this.platform), 'timeline', `/lol/match/v5/matches/${encodeURIComponent(id)}/timeline`); }
  mastery(puuid) { return this.get(this.platform, 'mastery', `/lol/champion-mastery/v4/champion-masteries/by-puuid/${encodeURIComponent(puuid)}/top?count=40`); }
  ranks(puuid) { return this.get(this.platform, 'league', `/lol/league/v4/entries/by-puuid/${encodeURIComponent(puuid)}`); }
}
