import { h, s, api, icon, nameOf, ctx, segmented } from './ui.js';

const ROLES = [['TOP', 'Top'], ['JUNGLE', 'Jungla'], ['MIDDLE', 'Mid'], ['BOTTOM', 'Bot'], ['UTILITY', 'Soporte']];
const board = { role: 'MIDDLE', allies: {}, enemies: [null, null, null, null, null], bans: [], onlyPool: true, linked: null };

/** Vuelca la selección de campeones que llega del cliente. */
export function importSelect(sel) {
  if (!sel) return false;
  if (sel.role) board.role = sel.role;
  board.allies = {}; const open = ROLES.map(r => r[0]).filter(r => r !== board.role);
  for (const p of sel.allies) { const r = p.role && open.includes(p.role) ? p.role : open.find(x => !board.allies[x] && !sel.allies.some(q => q.role === x)) ?? open.find(x => !board.allies[x]); if (r) board.allies[r] = p.id; }
  board.enemies = Array.from({ length: 5 }, (_, i) => sel.enemies[i]?.id ?? null); board.bans = sel.bans; board.linked = true;
  return true;
}

function choose(title, taken) {
  return new Promise(done => {
    const all = [...ctx.champs.values()].filter(c => !taken.has(c.id)), norm = x => x.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase();
    const pool = h('div', { class: 'pool' }), dlg = h('dialog', { 'aria-label': title, onclose: () => { const v = dlg.returnValue; dlg.remove(); done(v === '' ? undefined : v === '-' ? null : v); } });
    const draw = q => pool.replaceChildren(...all.filter(c => norm(c.name).includes(norm(q)) || norm(c.id).includes(norm(q)))
      .sort((a, b) => norm(b.name).startsWith(norm(q)) - norm(a.name).startsWith(norm(q))).map(c => h('button', { type: 'button', onclick: () => dlg.close(c.id) }, icon(c.id), c.name)));
    dlg.append(h('h2', {}, title), h('input', { 'aria-label': 'Buscar campeón', placeholder: 'Escribe un nombre', autofocus: true, style: { marginTop: '14px' }, oninput: e => draw(e.target.value), onkeydown: e => { if (e.key === 'Enter') pool.firstElementChild?.click(); } }), pool,
      h('button', { type: 'button', onclick: () => dlg.close('-') }, 'Dejar vacío'), ' ', h('button', { type: 'button', class: 'plain', onclick: () => dlg.close('') }, 'Cancelar'));
    draw(''); document.body.append(dlg); dlg.showModal();
  });
}
const n1 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(1).replace('.', ',');
const list = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0]);

export async function draftView(root) {
  const redraw = () => { if (root.isConnected) { root.replaceChildren(); draftView(root); } };
  const taken = () => new Set([...Object.values(board.allies), ...board.enemies, ...board.bans].filter(Boolean));
  const slot = (id, label, mine, pick) => h('button', { type: 'button', class: `slot ${mine ? 'mine' : ''}`, onclick: pick, disabled: mine }, id ? icon(id, 'xl') : h('span', { class: 'icon xl' }, mine ? '?' : '+'), h('b', {}, id ? nameOf(id) : mine ? 'Tú' : 'Elegir'), h('span', { class: 'soft small' }, label));
  root.append(h('h1', {}, '¿Qué aguanta este draft?'),
    h('p', { class: 'soft', style: { marginTop: '10px' } }, 'NIQORA simula 220 finales posibles de la selección y mide cómo encaja cada campeón en ellos. Puntúa encaje de composiciones y tu historial; no predice si vas a ganar.'),
    h('div', { class: 'bar' }, h('div', {}, segmented('Tu rol', ROLES, board.role, r => { const old = board.allies[r]; delete board.allies[r]; if (old) board.allies[board.role] = old; board.role = r; redraw(); })),
      h('div', {}, segmented('Candidatos', [[true, 'Campeones que juegas'], [false, 'Todos']], board.onlyPool, v => { board.onlyPool = v; redraw(); })),
      h('button', { type: 'button', onclick: () => { Object.assign(board, { allies: {}, enemies: Array(5).fill(null), bans: [], linked: null }); redraw(); } }, 'Vaciar'),
      board.linked && h('p', { class: 'small' }, 'Conectado a tu selección de campeones. Se actualiza solo.')),
    h('div', { class: 'sides' },
      h('section', {}, h('h2', {}, 'Tu equipo'), h('div', { class: 'slots' }, ROLES.map(([r, name]) => slot(board.allies[r], name, r === board.role, async () => { const c = await choose(`Tu equipo, ${name.toLowerCase()}`, taken()); if (c !== undefined) { if (c) board.allies[r] = c; else delete board.allies[r]; redraw(); } })))),
      h('section', {}, h('h2', {}, 'Rival'), h('div', { class: 'slots' }, board.enemies.map((id, i) => slot(id, `Pick ${i + 1}`, false, async () => { const c = await choose('Campeón rival', taken()); if (c !== undefined) { board.enemies[i] = c; redraw(); } }))))));
  const out = h('div', {}); root.append(out);
  const r = await api('draft', { role: board.role, bans: board.bans, onlyPool: board.onlyPool, allies: Object.entries(board.allies).map(([role, id]) => ({ id, role })), enemies: board.enemies.filter(Boolean).map(id => ({ id })) });
  const by = new Map(r.options.map(o => [o.id, o]));
  const why = o => [o.adds.filter(a => a.value > 0).length && `Suma en ${list(o.adds.filter(a => a.value > 0).map(a => a.name.toLowerCase()))}.`, o.threats.length && `Le duele que salga ${list(o.threats.map(nameOf)).replace(/ y (?=[^ ]+$)/, ' o ')}.`,
    o.games ? `Tu historial: ${o.wins} de ${o.games} ganadas.` : 'No lo has jugado en tus partidas guardadas.', o.estimated && 'Rasgos estimados: campeón nuevo para NIQORA.'].filter(Boolean).join(' ');
  const cards = { safe: ['Seguro', 'low', 'en sus peores futuros'], balanced: ['Equilibrado', 'mid', 'en un futuro típico'], extreme: ['Extremo', 'high', 'si todo sale de cara'] };
  const profiles = p => { const m = new Map(); for (const k of Object.keys(cards)) if (p[k]) m.set(p[k], [...(m.get(p[k]) ?? []), k]); const out = [...m].map(([id, keys]) => ({ id, keys }));
    const other = r.options.find(o => !m.has(o.id)); // siempre hay al menos dos caminos: la decisión es del jugador
    if (out.length === 1 && other) out.push({ id: other.id, keys: ['balanced'], title: 'Otra opción' });
    return out; };
  const lo = Math.min(-2, ...r.options.map(o => o.low)), hi = Math.max(2, ...r.options.map(o => o.high)), X = v => ((v - lo) / (hi - lo)) * 100;
  out.append(r.widened ? h('p', { style: { marginTop: '22px' } }, 'Juegas menos de tres campeones libres en este rol, así que se comparan todos.') : '',
    h('div', { class: 'picks' }, profiles(r.picks).map(({ id, keys, title }) => { const o = by.get(id); return h('section', { class: 'pick' }, h('h3', {}, title ?? (keys.length === 3 ? 'El que más encaja en los tres perfiles' : list(keys.map((k, i) => (i ? cards[k][0].toLowerCase() : cards[k][0]))))),
      h('div', { class: 'who' }, icon(o.id, 'xl'), h('div', {}, h('strong', {}, nameOf(o.id)), keys.map(k => h('div', { class: 'soft small' }, `${n1(o[cards[k][1]])} ${cards[k][2]}`)))), h('p', { class: 'small' }, why(o))); })),
    h('div', { class: 'split' }, h('section', {}, h('h2', {}, 'Todas las opciones'), h('p', { class: 'soft small', style: { margin: '8px 0 12px' } }, `Cero es el candidato medio en ese mismo futuro; tu historial con el campeón suma aparte. La barra va del 10 % peor al 10 % mejor; el punto es la mediana. ${r.considered > r.options.length ? `Se muestran ${r.options.length} de ${r.considered}.` : ''}`),
      h('table', { class: 'opts' }, h('thead', {}, h('tr', {}, h('th', {}, 'Campeón'), h('th', { style: { width: '45%' } }, 'Encaje'), h('th', { class: 'n' }, 'Mediana'), h('th', { class: 'n hide' }, 'Partidas'))),
        h('tbody', {}, r.options.map(o => h('tr', {}, h('td', {}, icon(o.id), h('span', { class: 'name' }, nameOf(o.id))),
          h('td', {}, s('svg', { width: '100%', height: 20, role: 'img', 'aria-label': `De ${n1(o.low)} a ${n1(o.high)}` }, s('line', { x1: `${X(0)}%`, x2: `${X(0)}%`, y1: 0, y2: 20, stroke: 'var(--line)' }), s('line', { x1: `${X(o.low)}%`, x2: `${X(o.high)}%`, y1: 10, y2: 10, stroke: 'var(--soft)', 'stroke-width': 4, 'stroke-linecap': 'round' }), s('circle', { cx: `${X(o.mid)}%`, cy: 10, r: 6, fill: 'var(--you)', stroke: 'var(--deep)', 'stroke-width': 2 }))),
          h('td', { class: 'n' }, n1(o.mid)), h('td', { class: 'n hide' }, `${o.wins}/${o.games}`))))) ),
      h('section', {}, h('h2', {}, 'Cuándo sois fuertes'), phases(r.phases, Object.keys(board.allies).length, board.enemies.some(Boolean)))));
}

function phases(p, hasA, hasE) {
  if (!hasA && !hasE) return h('p', { class: 'soft', style: { marginTop: '8px' } }, 'Añade campeones para comparar la fuerza de cada equipo por fases.');
  const X = [40, 200, 360], Y = v => 150 - Math.min(1, v) * 130, line = (v, c, d) => [s('path', { d: v.map((y, i) => `${i ? 'L' : 'M'}${X[i]} ${Y(y)}`).join(''), fill: 'none', stroke: c, 'stroke-width': 3, 'stroke-dasharray': d }), v.map((y, i) => s('circle', { cx: X[i], cy: Y(y), r: 5, fill: c, stroke: 'var(--deep)', 'stroke-width': 2 }))];
  return h('div', {}, s('svg', { class: 'chart', viewBox: '0 0 400 185', role: 'img', 'aria-label': 'Fuerza de cada equipo por fase, sin contar tu pick' }, s('line', { class: 'grid', x1: 20, x2: 380, y1: 150, y2: 150 }), ['Líneas', 'Media', 'Final'].map((t, i) => s('text', { x: X[i], y: 174, 'text-anchor': 'middle' }, t)), hasE && line(p.enemies, 'var(--bad)', '6 5'), hasA && line(p.allies, 'var(--you)')),
    h('p', { class: 'small', style: { marginTop: '8px' } }, hasA && h('span', { style: { marginRight: '18px' } }, h('i', { class: 'key' }), ' Tu equipo sin ti'), hasE && h('span', {}, h('i', { class: 'key b' }), ' Rival, línea discontinua')));
}
