import { h, api, ctx, clock, signed, tip } from './ui.js';
import { raceView } from './race.js';
import { autopsyView } from './autopsy.js';
import { draftView, importSelect } from './draft.js';
import { patternsView } from './patterns.js';
import { settingsView, welcomeView } from './settings.js';

const VIEWS = { carrera: ['Carrera', raceView], autopsia: ['Autopsia', autopsyView], draft: ['Draft', draftView], patrones: ['Patrones', patternsView], ajustes: ['Ajustes', settingsView] };
const main = document.getElementById('main'), nav = document.getElementById('nav'), status = document.getElementById('status'), bar = document.getElementById('livebar');
const go = (view, params) => { location.hash = `#${view}?${new URLSearchParams(params)}`; };
let turn = 0, current;

async function render() {
  const [name, query] = location.hash.slice(1).split('?'), view = VIEWS[name] ? name : 'carrera', mine = ++turn, moved = current && current !== view;
  current = view; tip.hide();
  nav.replaceChildren(...(ctx.state.ready ? Object.entries(VIEWS).map(([k, [t]]) => h('a', { href: `#${k}`, 'aria-current': k === view ? 'page' : null }, t)) : []));
  document.title = `${ctx.state.ready ? VIEWS[view][0] : 'Bienvenida'} | NIQORA LOL`;
  const root = h('div', {});
  // Se monta al terminar para no dejar la pantalla en blanco mientras llegan los datos.
  try { if (!ctx.state.ready) welcomeView(root); else if (view === 'draft') { main.replaceChildren(root); await draftView(root); } else await VIEWS[view][1](root, { params: new URLSearchParams(query), go }); }
  catch (e) { root.replaceChildren(h('h1', {}, 'No se pudo cargar'), h('p', { class: 'error', role: 'alert' }, e.message), h('button', { onclick: render }, 'Reintentar')); }
  if (mine !== turn) return;
  if (!root.isConnected) main.replaceChildren(root);
  if (moved) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
}
function drawStatus() {
  const st = ctx.state, y = st.sync;
  status.replaceChildren(...(!st.ready ? [] : [h('strong', {}, st.player.tag ? `${st.player.name}#${st.player.tag}` : 'Datos de ejemplo'), h('br'),
    y?.running ? (y.total ? `Descargando ${y.done} de ${y.total}` : 'Buscando partidas') : y?.error ? h('span', { class: 'error' }, y.error) : `${st.count} partidas`]));
}

ctx.state = await api('state');
ctx.champs = new Map((await api('champions')).map(c => [c.id, c]));
addEventListener('hashchange', () => { drawStatus(); render(); });
drawStatus(); render();

const live = new EventSource('/api/events');
live.addEventListener('state', e => { const old = ctx.state; ctx.state = JSON.parse(e.data); drawStatus(); if (old.count !== ctx.state.count || old.ready !== ctx.state.ready || (current === 'ajustes' && old.sync?.running !== ctx.state.sync?.running)) render(); });
live.addEventListener('live', e => {
  const l = JSON.parse(e.data); bar.hidden = !l?.gap;
  if (l?.gap) bar.replaceChildren(`${ctx.state.demo ? 'Partida simulada' : 'En partida'}, ${clock(l.t)}: ${signed(l.gap.cs)} súbditos y ${signed(l.gap.level)} niveles frente a tu fantasma.`, h('a', { href: '/overlay', target: '_blank' }, 'Abrir la franja'));
});
live.addEventListener('select', e => { const { select } = JSON.parse(e.data); if (importSelect(select)) { if (current !== 'draft') location.hash = '#draft'; else render(); } });
