// Respeta los límites que Riot anuncia en cada respuesta (X-App-Rate-Limit y X-Method-Rate-Limit).
const parse = h => h.split(',').map(x => x.split(':').map(Number)).filter(([n, s]) => n > 0 && s > 0);
// Límites de una clave personal, usados hasta que Riot responda con los reales.
const DEFAULT = '20:1,100:120';

export class Limiter {
  constructor({ now = Date.now, sleep = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
    Object.assign(this, { now, sleep, buckets: new Map(), paused: new Map(), queue: Promise.resolve() });
  }
  bucket(key, fallback) {
    if (!this.buckets.has(key)) this.buckets.set(key, { limits: fallback ? parse(fallback) : [], hits: [] });
    return this.buckets.get(key);
  }
  delay(key) {
    const b = this.buckets.get(key), now = this.now();
    let wait = Math.max(0, (this.paused.get(key) ?? 0) - now);
    if (!b) return wait;
    const longest = Math.max(1, ...b.limits.map(l => l[1])) * 1000;
    b.hits = b.hits.filter(t => now - t <= longest);
    for (const [n, s] of b.limits) {
      const inWindow = b.hits.filter(t => now - t < s * 1000);
      if (inWindow.length >= n) wait = Math.max(wait, inWindow[inWindow.length - n] + s * 1000 - now + 50);
    }
    return wait;
  }
  /** Reserva un hueco. Las reservas van en serie para que dos peticiones no tomen el mismo. */
  take(app, method) {
    const run = this.queue.then(async () => {
      this.bucket(app, DEFAULT); this.bucket(method);
      for (let w; (w = Math.max(this.delay(app), this.delay(method))) > 0;) await this.sleep(w);
      const t = this.now();
      this.buckets.get(app).hits.push(t); this.buckets.get(method).hits.push(t);
    });
    this.queue = run.catch(() => {});
    return run;
  }
  learn(app, method, headers) {
    const a = headers.get('x-app-rate-limit'), m = headers.get('x-method-rate-limit');
    if (a) this.bucket(app).limits = parse(a);
    if (m) this.bucket(method).limits = parse(m);
  }
  pause(key, seconds) { this.paused.set(key, this.now() + seconds * 1000); }
}
