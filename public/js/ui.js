// Utilidades de interfaz. Todo el texto entra por nodos de texto: nunca se interpreta HTML ajeno.
const SVG = 'http://www.w3.org/2000/svg';
function fill(el, props, kids) {
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') Object.assign(el.style, v);
    else if (k === 'value' || k === 'checked' || k === 'disabled') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(k => k != null && k !== false));
  return el;
}
export const h = (tag, props, ...kids) => fill(document.createElement(tag), props, kids);
export const s = (tag, props, ...kids) => fill(document.createElementNS(SVG, tag), props, kids);

export async function api(path, body) {
  let r;
  try { r = await fetch(`/api/${path}`, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
  catch { throw new Error('NIQORA no responde. Comprueba que el programa sigue abierto.'); }
  const v = await r.json();
  if (!r.ok) throw new Error(v.error);
  return v;
}

export const clock = ms => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
export const pct = x => `${Math.round(x * 100)}\u00a0%`;
export const signed = n => (n > 0 ? `+${n.toLocaleString('es')}` : n < 0 ? `−${Math.abs(n).toLocaleString('es')}` : '0');
export const day = t => new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'short' });

export const ctx = { state: null, champs: new Map() };
export const nameOf = id => ctx.champs.get(id)?.name ?? id;
export function icon(id, size = '') {
  const el = h('span', { class: `icon ${size}`, 'aria-hidden': 'true' }, nameOf(id).slice(0, 2));
  if (ctx.state?.version && ctx.champs.has(id)) {
    const img = h('img', { src: `https://ddragon.leagueoflegends.com/cdn/${ctx.state.version}/img/champion/${id}.png`, alt: '', loading: 'lazy' });
    img.addEventListener('load', () => el.replaceChildren(img)); img.loading = 'eager';
  }
  return el;
}

const tipEl = document.getElementById('tip');
export const tip = {
  show(e, ...kids) { tipEl.replaceChildren(...kids); tipEl.hidden = false; const r = tipEl.getBoundingClientRect(); tipEl.style.left = `${Math.min(innerWidth - r.width - 8, e.clientX + 14)}px`; tipEl.style.top = `${Math.max(8, e.clientY - r.height - 12)}px`; },
  hide() { tipEl.hidden = true; },
};
export const segmented = (label, options, value, onpick) => h('div', { class: 'seg', role: 'group', 'aria-label': label },
  options.map(([v, text]) => h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: () => onpick(v) }, text)));

/** Mapa esquemático dibujado a mano; coordenadas del juego con el origen abajo a la izquierda. */
export const M = 14870;
export function rift(...layers) {
  const camps = [[3800, 7900], [2100, 8400], [3700, 6500], [7000, 5400], [7800, 4000], [8400, 2600]];
  const towers = [[1000, 10400], [1500, 6700], [1170, 4300], [5850, 6400], [5050, 4800], [3650, 3700], [10500, 1000], [6900, 1500], [4300, 1250]];
  const both = l => [...l, ...l.map(([x, y]) => [M - x, M - y])];
  return s('svg', { class: 'map', viewBox: `0 0 ${M} ${M}`, role: 'img', 'aria-label': 'Mapa de la Grieta del Invocador' },
    s('defs', {}, s('clipPath', { id: 'land' }, s('rect', { width: M, height: M, rx: 900 }))),
    s('g', { 'clip-path': 'url(#land)' }, s('g', { transform: `translate(0 ${M}) scale(1 -1)` },
      s('rect', { class: 'land', width: M, height: M }),
      both(camps).map(([x, y]) => s('circle', { class: 'camp', cx: x, cy: y, r: 640 })),
      s('path', { class: 'river', d: `M1800 13100 C4300 11300 4700 9700 7435 7435 S10900 4000 13100 1800` }),
      s('path', { class: 'lane', d: `M1200 1200V13000Q1300 13600 1900 13670H13670 M1200 1200H13000Q13600 1300 13670 1900V13670 M1200 1200L13670 13670` }),
      s('circle', { class: 'base', cx: 900, cy: 900, r: 3000 }), s('circle', { class: 'base', cx: M - 900, cy: M - 900, r: 3000 }),
      both(towers).map(([x, y]) => s('circle', { class: 'tower', cx: x, cy: y, r: 170 })),
      layers)));
}

/** Gráfico de línea con eje, retícula y lectura al pasar el cursor. */
export function lineChart({ height = 220, width = innerWidth < 700 ? 440 : 900, series, x: [x0, x1], y: [y0, y1], ticks, fmtY, marks = [], onhover, zero, label, pad = [14, 60, 26, 52] }) {
  const [pt, pr, pb, pl] = pad, X = t => pl + ((t - x0) / (x1 - x0)) * (width - pl - pr), Y = v => pt + ((y1 - v) / (y1 - y0)) * (height - pt - pb);
  const cross = s('line', { class: 'zero', y1: pt, y2: height - pb, visibility: 'hidden' });
  const step = width < 700 ? 10 : 5, minutes = []; for (let m = 0; m * 60_000 <= x1; m += step) minutes.push(m);
  const svg = s('svg', { class: 'chart', viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': label },
    ticks.map(t => [s('line', { class: t === zero ? 'zero' : 'grid', x1: pl, x2: width - pr, y1: Y(t), y2: Y(t) }), s('text', { x: pl - 10, y: Y(t) + 4, 'text-anchor': 'end' }, fmtY(t))]),
    minutes.map(m => s('text', { x: X(m * 60_000), y: height - 6, 'text-anchor': 'middle' }, m ? `${m} min` : '0')),
    cross,
    series.map(l => s('path', { d: l.points.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(''), fill: 'none', stroke: l.color, 'stroke-width': l.w ?? 2.5, 'stroke-dasharray': l.dash, 'stroke-linejoin': 'round' })),
    marks.map(m => m(X, Y)));
  const at = e => { const r = svg.getBoundingClientRect(); return x0 + (((e.clientX - r.left) / r.width) * width - pl) / (width - pl - pr) * (x1 - x0); };
  if (onhover) {
    svg.addEventListener('pointermove', e => {
      const t = at(e);
      const p = series[0].points.reduce((a, b) => (Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a));
      cross.setAttribute('x1', X(p[0])); cross.setAttribute('x2', X(p[0])); cross.setAttribute('visibility', 'visible'); onhover(e, p[0]);
    });
    svg.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); tip.hide(); });
  }
  return { svg, X, at };
}
export const matchPicker = (matches, id, go) => h('label', {}, 'Partida', h('select', { onchange: e => go(e.target.value) },
  matches.map(m => h('option', { value: m.id, selected: m.id === id }, `${day(m.start)}, ${nameOf(m.champion)} ${m.kills}/${m.deaths}/${m.assists}, ${m.win ? 'victoria' : 'derrota'}`))));
