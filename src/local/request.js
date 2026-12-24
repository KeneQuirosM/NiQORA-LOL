import https from 'node:https';
import { readFileSync } from 'node:fs';

const ca = readFileSync(new URL('./riotgames.pem', import.meta.url));

/** GET a un servicio de Riot en este mismo equipo. Se exige su certificado raíz; solo se omite el nombre de host, que nunca es 127.0.0.1. */
export function localGet(port, path, { auth, timeout = 1500, tls = { ca, checkServerIdentity: () => undefined } } = {}) {
  return new Promise((resolve, reject) => {
    const req = https.request({ host: '127.0.0.1', port, path, method: 'GET', timeout, ...tls,
      headers: { Accept: 'application/json', ...(auth && { Authorization: `Basic ${Buffer.from(`riot:${auth}`).toString('base64')}` }) } }, res => {
      let body = '';
      res.setEncoding('utf8').on('data', c => { body += c; }).on('error', reject).on('end', () => {
        if (res.statusCode !== 200) return reject(Object.assign(new Error(`HTTP ${res.statusCode}`), { status: res.statusCode }));
        try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
      });
    });
    req.on('timeout', () => req.destroy(new Error('timeout'))).on('error', reject).end();
  });
}
