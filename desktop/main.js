// Ventana principal y franja en vivo. La franja es una ventana normal del sistema, siempre encima y transparente a los clics:
// no se inyecta en el juego ni lee su memoria. Exige jugar en modo "Sin bordes" o "Ventana".
import { app, BrowserWindow, globalShortcut, screen, shell } from 'electron';
import { join } from 'node:path';
import { start } from '../src/server/start.js';

if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(async () => {
  const { app: core, url, close } = await start({ dir: join(app.getPath('userData'), 'niqora') });
  const safe = { contextIsolation: true, nodeIntegration: false, sandbox: true };
  const win = new BrowserWindow({ width: 1400, height: 920, minWidth: 420, backgroundColor: '#07303a', autoHideMenuBar: true, webPreferences: safe });
  win.webContents.on('will-navigate', (e, to) => { if (!to.startsWith(`${url}/`)) e.preventDefault(); });
  win.webContents.setWindowOpenHandler(({ url: to }) => { if (to === `${url}/overlay`) toggle(true); else if (to.startsWith('https://')) shell.openExternal(to); return { action: 'deny' }; });
  win.loadURL(url);

  let strip = null, wanted = true, forced = false;
  const draw = on => {
    if (on && !strip) {
      const { x, y, width } = screen.getPrimaryDisplay().workArea;
      strip = new BrowserWindow({ x: x + Math.round(width / 2) - 340, y: y + 8, width: 680, height: 72, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, webPreferences: safe });
      strip.setAlwaysOnTop(true, 'screen-saver'); strip.setIgnoreMouseEvents(true); strip.loadURL(`${url}/overlay`);
      strip.on('closed', () => { strip = null; });
    } else if (!on && strip) strip.close();
  };
  const update = () => draw(wanted && (forced || (!!core.live && !core.demo)));
  const toggle = on => { forced = on ?? !strip; wanted = on ?? !strip; update(); };
  core.on('live', update);
  globalShortcut.register('CommandOrControl+Shift+G', () => toggle());
  app.on('second-instance', () => { if (win.isMinimized()) win.restore(); win.focus(); });
  win.on('closed', () => { globalShortcut.unregisterAll(); close(); app.quit(); });
});
