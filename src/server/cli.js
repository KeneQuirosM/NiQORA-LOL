#!/usr/bin/env node
import { fileURLToPath } from 'node:url';
import { start } from './start.js';

try { process.loadEnvFile(); } catch { /* .env es opcional */ }
const dir = process.env.NIQORA_DATA || fileURLToPath(new URL('../../data', import.meta.url));
try {
  const { url } = await start({ dir, port: Number(process.env.PORT) || 4777 });
  console.log(`NIQORA LOL está en ${url}`);
} catch (e) {
  console.error(e.code === 'EADDRINUSE' ? 'El puerto está ocupado. Cierra la otra copia de NIQORA o cambia PORT en .env.' : e);
  process.exit(1);
}
