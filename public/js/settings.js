import { h, api, ctx } from './ui.js';

function setupForm(button) {
  const st = ctx.state, err = h('p', { class: 'error', role: 'alert' }), send = h('button', { class: 'main' }, button);
  const f = h('form', { class: 'setup', onsubmit: async e => { e.preventDefault(); err.textContent = ''; send.disabled = true;
    const next = f.riotId.value.trim();
    if (st.player?.tag && next.toLowerCase() !== `${st.player.name}#${st.player.tag}`.toLowerCase() && !confirm('Cambiar de jugador borra las partidas guardadas del anterior. ¿Continuar?')) { send.disabled = false; return; }
    try { ctx.state = await api('setup', { riotId: next, platform: f.platform.value, key: f.key.value, lcuDir: f.lcuDir.value }); location.hash = '#ajustes'; dispatchEvent(new Event('hashchange')); } catch (x) { err.textContent = x.message; } send.disabled = false; } },
  h('label', {}, 'Tu Riot ID', h('input', { name: 'riotId', placeholder: 'Nombre#EUW', required: true, autocomplete: 'off', value: st.player?.tag ? `${st.player.name}#${st.player.tag}` : '' })),
  h('label', {}, 'Servidor', h('select', { name: 'platform' }, Object.entries(st.platforms).map(([k, v]) => h('option', { value: k, selected: k === st.platform }, v)))),
  h('label', {}, 'Clave de la API de Riot', h('span', {}, 'Gratis en developer.riotgames.com. Se guarda solo en este equipo.', st.hasKey ? ' Ya hay una guardada; déjalo vacío para conservarla.' : ''), h('input', { name: 'key', type: 'password', placeholder: 'RGAPI-…', autocomplete: 'off' })),
  h('label', {}, 'Carpeta de League of Legends', h('span', {}, 'Solo si no está en C:\\Riot Games\\League of Legends.'), h('input', { name: 'lcuDir', value: st.lcuDir, autocomplete: 'off' })), err, h('div', {}, send));
  return f;
}
export function welcomeView(root) {
  const err = h('p', { class: 'error', role: 'alert' });
  root.append(h('div', { class: 'welcome' }, h('div', {}, h('h1', {}, 'Corre contra tu mejor partida'), h('p', { class: 'lead' }, 'NIQORA convierte tus partidas en un fantasma y te hace competir contra él: en el mapa, minuto a minuto, y también mientras juegas.'),
    h('button', { type: 'button', onclick: () => api('demo', { on: true }).then(st => { ctx.state = st; location.hash = '#carrera'; dispatchEvent(new Event('hashchange')); }, e => { err.textContent = e.message; }) }, 'Probar con partidas de ejemplo'), err), h('div', {}, h('h2', { style: { marginBottom: '20px' } }, 'Conecta tu cuenta'), setupForm('Descargar mis partidas'))));
}
export function settingsView(root) {
  const st = ctx.state, err = h('p', { class: 'error', role: 'alert' }), refresh = () => dispatchEvent(new Event('hashchange'));
  const act = (path, body) => () => { err.textContent = ''; api(path, body).then(v => { if (v.platforms) ctx.state = v; return api('state'); }).then(v => { ctx.state = v; refresh(); }).catch(e => { err.textContent = e.message; }); };
  const m = st.model, loss = x => x.toFixed(3).replace('.', ',');
  root.append(h('h1', {}, 'Ajustes'), err, h('div', { class: 'settings' }, h('div', {}, h('section', {}, h('h2', { style: { marginBottom: '18px' } }, st.player?.tag ? 'Tu cuenta' : 'Conecta tu cuenta'), setupForm(st.player?.tag ? 'Guardar y descargar' : 'Descargar mis partidas'))),
    h('div', {},
      h('section', {}, h('h2', {}, 'Partidas'), st.demo ? h('p', {}, 'Estás viendo partidas inventadas. Ninguna es de un jugador real.') : h('p', {}, `${st.count} partidas guardadas en este equipo. Solo se analizan las de la Grieta de más de 15 minutos.`),
        st.ranks.map(r => h('p', { class: 'small' }, `${{ RANKED_SOLO_5x5: 'Clasificatoria individual', RANKED_FLEX_SR: 'Clasificatoria flexible' }[r.queueType] ?? r.queueType}: ${r.tier[0] + r.tier.slice(1).toLowerCase()} ${r.rank}, ${r.leaguePoints} PL`)),
        st.demo ? h('button', { onclick: act('demo', { on: false }) }, 'Salir de la demostración') : h('button', { onclick: act('sync', {}), disabled: !!st.sync?.running }, st.sync?.running ? 'Descargando' : 'Buscar partidas nuevas')),
      h('section', {}, h('h2', {}, 'Estimación de victoria'), h('p', {}, m.adopted ? `Calibrada con ${m.n} partidas. Error ${loss(m.lossTrained)} frente a ${loss(m.lossPrior)} sin calibrar, medido en partidas que el modelo no había visto.` : m.lossPrior ? `Con tus ${m.n} partidas la calibración no mejoraba la versión de serie, así que se mantiene esa.` : 'Usa pesos generales puestos a mano. Puedes ajustarla a tus partidas; solo se adoptan si aciertan más.'),
        h('button', { onclick: act('train', {}) }, 'Calibrar con mis partidas')),
      h('section', {}, h('h2', {}, 'Durante la partida'), h('p', {}, 'La franja compara tus súbditos, nivel y muertes con tu fantasma. No muestra nada del rival ni de tus compañeros. Ábrela en otra pantalla o usa la app de escritorio.'), h('a', { href: '/overlay', target: '_blank' }, 'Abrir la franja en vivo')),
      !st.demo && h('section', {}, h('h2', {}, 'Borrar mis datos'), h('p', {}, 'Elimina la clave, las partidas, la calibración y los pactos de este equipo.'), h('button', { onclick: () => confirm('Se borrará todo lo que NIQORA guarda en este equipo. ¿Continuar?') && act('wipe', {})() }, 'Borrar todo')))));
}
