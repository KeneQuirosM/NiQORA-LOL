import { Store } from './store.js';
import { App } from './app.js';
import { createServer } from './http.js';

export async function start({ dir, port = 0 }) {
  const app = await new App(await new Store(dir).init()).init();
  const server = createServer(app);
  app.setMaxListeners(50);
  await new Promise((ok, fail) => server.once('error', fail).listen(port, '127.0.0.1', ok));
  let stop = false;
  (async function loop() { while (!stop) { await app.tick().catch(e => console.error('en vivo:', e.message)); await new Promise(r => setTimeout(r, 1000)); } })();
  return { app, url: `http://127.0.0.1:${server.address().port}`, close: () => { stop = true; server.closeAllConnections(); server.close(); } };
}
