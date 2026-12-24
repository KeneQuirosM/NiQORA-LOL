import { mkdir, readFile, writeFile, readdir, rm, rename } from 'node:fs/promises';
import { gzip, gunzip } from 'node:zlib';
import { promisify } from 'node:util';
import { join } from 'node:path';

const zip = promisify(gzip), unzip = promisify(gunzip);
const SAFE = /^[A-Za-z0-9_]+$/;

export class Store {
  constructor(dir) { this.dir = dir; this.games = join(dir, 'games'); }
  async init() { await mkdir(this.games, { recursive: true }); return this; }
  read(name, fallback) { return readFile(join(this.dir, `${name}.json`), 'utf8').then(JSON.parse).catch(() => fallback); }
  /** Escribe y renombra: un cierre a mitad no deja un archivo a medias. La clave vive aquí, de ahí el modo 600. */
  async write(name, value) {
    const f = join(this.dir, `${name}.json`);
    await writeFile(`${f}.tmp`, JSON.stringify(value, null, 2), { mode: 0o600 });
    await rename(`${f}.tmp`, f);
  }
  async ids() { return (await readdir(this.games)).filter(f => f.endsWith('.gz')).map(f => f.slice(0, -3)); }
  async saveGame(id, data) {
    if (!SAFE.test(id)) throw new Error('id de partida no válido');
    await writeFile(join(this.games, `${id}.gz`), await zip(JSON.stringify(data)));
  }
  async loadGame(id) { try { return JSON.parse(await unzip(await readFile(join(this.games, `${id}.gz`)))); } catch { return null; } }
  async wipe() { await rm(this.dir, { recursive: true, force: true }); await this.init(); }
}
