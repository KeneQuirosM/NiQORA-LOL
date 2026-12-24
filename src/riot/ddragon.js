import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const HOST = 'https://ddragon.leagueoflegends.com';
/** Data Dragon es público y no usa clave. Sin red se usa la última copia guardada. */
export async function loadDragon(dir, { fetch: f = globalThis.fetch, lang = 'es_ES' } = {}) {
  const file = join(dir, 'ddragon.json');
  const cached = await readFile(file, 'utf8').then(JSON.parse).catch(() => null);
  const get = async p => { const r = await f(HOST + p, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
  try {
    const version = (await get('/api/versions.json'))[0];
    if (cached?.version === version) return cached;
    const full = (await get(`/cdn/${version}/data/${lang}/champion.json`)).data;
    const champions = Object.fromEntries(Object.values(full).map(({ id, key, name, tags, info, stats }) => [id, { id, key, name, tags, info, stats: { attackrange: stats?.attackrange } }]));
    const fresh = { version, champions };
    await writeFile(file, JSON.stringify(fresh));
    return fresh;
  } catch { return cached; }
}
