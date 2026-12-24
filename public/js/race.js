import { h, s, api, clock, signed, day, icon, nameOf, segmented, rift, lineChart, matchPicker } from './ui.js';
import { sample } from './ghost.js';

const MODES = [['best', 'Tu mejor partida'], ['usual', 'Tu partida normal'], ['ideal', 'Tu partida ideal']];
const BASIS = { champion: g => `tus ${g.n} partidas con el mismo campeón`, role: g => `tus ${g.n} partidas en el mismo rol, porque aún tienes pocas con este campeón`, all: g => `tus ${g.n} partidas, porque aún tienes pocas con este campeón y rol` };
const explain = g => ({ best: `La partida con mejor ritmo al minuto 15 (oro ganado menos 300 por muerte) entre ${BASIS[g.basis](g)}: ${nameOf(g.champion)}, ${day(g.start)}.`,
  usual: `La mediana de ${BASIS[g.basis](g)}. No tiene ruta en el mapa porque no es una sola partida.`,
  ideal: `Tu mejor tramo de cada 5 minutos, encadenado, entre ${BASIS[g.basis](g)}. Nunca lo has jugado entero.` })[g.mode];

export async function raceView(root, { params, go }) {
  const matches = await api('matches');
  if (!matches.length) return root.append(h('h1', {}, 'Todavía no hay partidas'), h('p', { class: 'soft' }, 'NIQORA necesita partidas de la Grieta de más de 15 minutos. Juega una y pulsa «Buscar partidas nuevas» en Ajustes.'));
  const id = matches.some(m => m.id === params.get('id')) ? params.get('id') : matches[0].id, mode = params.get('ghost') ?? 'best';
  const { match: d, ghost: g, splits } = await api(`race?id=${id}&ghost=${mode}`);
  const nav = (i, m) => go('carrera', { id: i, ghost: m });
  root.append(h('h1', {}, 'Tú contra tu fantasma'),
    h('div', { class: 'bar' }, matchPicker(matches, id, i => nav(i, mode)), h('div', {}, segmented('Fantasma', MODES, mode, m => { api('ghost', { mode: m }).catch(() => {}); nav(id, m); }))));
  if (!g) return root.append(h('p', {}, 'Con una sola partida no hay con quién correr. Juega otra y tu fantasma aparecerá aquí.'));

  const end = Math.min(d.track.at(-1).t, g.track.at(-1).t), roams = g.track[0].x != null;
  const trail = (c, w, o) => s('path', { fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: o });
  const tG = trail('var(--ghost)', 150, 0.4), tM = trail('var(--you)', 150, 0.5);
  const dG = s('circle', { r: 400, fill: 'var(--deep)', 'fill-opacity': 0.5, stroke: 'var(--ghost)', 'stroke-width': 150 }), dM = s('circle', { r: 430, fill: 'var(--you)', stroke: 'var(--deep)', 'stroke-width': 130 });
  const big = h('div', { class: 'big' }), verdict = h('p', { class: 'verdict' }), statM = h('span', { class: 'soft small' }), statG = h('span', { class: 'soft small' });
  const rows = splits.map(x => h('tr', {}, h('th', { scope: 'row' }, `Minuto ${x.t / 60_000}`), ...['gold', 'cs', 'level', 'deaths'].map(k => {
    const v = x.gap[k], good = k === 'deaths' ? v < 0 : v > 0;
    return h('td', { class: `n ${v ? (good ? 'up' : 'down') : ''}` }, signed(v));
  })));

  const gaps = d.track.filter(f => f.t <= end).map(f => [f.t, f.gold - sample(g.track, f.t).gold]);
  const top = Math.ceil(Math.max(1000, ...gaps.map(p => Math.abs(p[1]))) / 1000) * 1000;
  let head;
  const { svg, X, at } = lineChart({ height: 150, series: [{ points: gaps, color: 'var(--you)' }], x: [0, end], y: [-top, top], ticks: [top, 0, -top], zero: 0, fmtY: signed, pad: [10, 8, 24, 58],
    label: 'Diferencia de oro con el fantasma a lo largo de la partida', marks: [() => (head = s('line', { y1: 6, y2: 128, stroke: 'var(--ink)', 'stroke-width': 2 }))] });
  svg.style.cursor = 'pointer';
  svg.addEventListener('click', e => set(at(e)));

  let t = 0, playing = false, last = 0;
  const slide = h('input', { type: 'range', min: 0, max: end, step: 1000, 'aria-label': 'Momento de la partida', oninput: e => set(+e.target.value) });
  const btn = h('button', { class: 'main', type: 'button', onclick: () => { if (t >= end) t = 0; playing = !playing; last = 0; label(); if (playing) requestAnimationFrame(frame); } });
  const label = () => { btn.textContent = playing ? 'Pausar' : t >= end ? 'Repetir' : 'Correr'; };
  const path = track => { // últimos 3 minutos, sin unir los regresos a base
    let out = '', prev = null;
    for (let k = Math.max(0, t - 180_000); k <= t; k += 6000) { const p = sample(track, k); out += `${prev && Math.hypot(p.x - prev.x, p.y - prev.y) < 2500 ? 'L' : 'M'}${p.x | 0} ${p.y | 0}`; prev = p; }
    return out;
  };
  function set(v) {
    t = Math.max(0, Math.min(end, v));
    const a = sample(d.track, t), b = sample(g.track, t), gap = a.gold - b.gold;
    dM.setAttribute('transform', `translate(${a.x} ${a.y})`); tM.setAttribute('d', path(d.track));
    if (roams) { dG.setAttribute('transform', `translate(${b.x} ${b.y})`); tG.setAttribute('d', path(g.track)); }
    big.textContent = signed(gap);
    verdict.textContent = `${gap > 0 ? 'de oro por delante' : gap < 0 ? 'de oro por detrás' : 'Empate de oro'} en el ${clock(t)}`;
    const line = f => `${f.cs} súbditos, nivel ${f.level}, ${f.deaths} ${f.deaths === 1 ? 'muerte' : 'muertes'}`;
    statM.textContent = line(a); statG.textContent = line(b);
    rows.forEach((r, i) => { r.className = splits[i].t > t ? 'later' : splits[i].t > t - 60_000 ? 'now' : ''; });
    head.setAttribute('x1', X(t)); head.setAttribute('x2', X(t)); slide.value = t; slide.setAttribute('aria-valuetext', clock(t));
    if (t >= end) playing = false; label();
  }
  function frame(now) { if (!playing || !root.isConnected) return; if (last) set(t + (now - last) * 60); last = now; if (playing) requestAnimationFrame(frame); }

  root.append(h('div', { class: 'race' },
    rift(roams && [tG, dG], tM, dM),
    h('div', {}, big, verdict,
      h('div', { class: 'runners' }, h('div', {}, h('i', { class: 'key' }), icon(d.champion), h('div', {}, h('strong', {}, 'Tú'), h('br'), statM)),
        h('div', {}, h('i', { class: 'key g' }), g.champion && icon(g.champion), h('div', {}, h('strong', {}, 'Fantasma'), h('br'), statG))),
      h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Tu ventaja'), h('th', { class: 'n' }, 'Oro'), h('th', { class: 'n' }, 'Súbditos'), h('th', { class: 'n' }, 'Nivel'), h('th', { class: 'n' }, 'Muertes'))), h('tbody', {}, rows)),
      h('p', { class: 'soft small', style: { marginTop: '16px' } }, explain(g)))),
    h('div', { class: 'player' }, btn, slide, h('div', { class: 'chart' }, svg)));
  set(Math.min(end, 900_000));
}
