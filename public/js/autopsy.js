import { h, s, api, clock, pct, nameOf, lineChart, matchPicker, tip } from './ui.js';

const THING = { DRAGON: 'el dragón', BARON_NASHOR: 'el Barón', RIFTHERALD: 'el Heraldo' };
const points = x => `${Math.abs(x * 100).toFixed(1).replace('.', ',')} puntos`;

export async function autopsyView(root, { params, go }) {
  const matches = await api('matches');
  if (!matches.length) return root.append(h('h1', {}, 'Todavía no hay partidas'), h('p', { class: 'soft' }, 'Cuando descargues una, aquí verás en qué momento se decidió.'));
  const id = matches.some(m => m.id === params.get('id')) ? params.get('id') : matches[0].id, out = new Set();
  const title = h('h1', {}), sub = h('p', { class: 'soft', style: { marginTop: '10px' } }), plot = h('div', {}), effect = h('p', { style: { marginTop: '10px' } }), list = h('ul', { class: 'deaths' }), swings = h('div', {});
  root.append(title, sub, h('div', { class: 'bar' }, matchPicker(matches, id, i => go('autopsia', { id: i }))), plot, effect,
    h('div', { class: 'cut' }, h('section', {}, h('h2', {}, 'Borra una muerte'), h('p', { class: 'soft' }, 'Márcala y la curva se recalcula sin el oro que entregó. Solo cuenta ese oro: lo que vino después no se adivina. A la derecha, la probabilidad de ganar que te costó cada una.'), list),
      h('section', {}, h('h2', {}, 'Los minutos que más pesaron'), h('p', { class: 'soft' }, 'En negrita, las jugadas en las que participaste.'), swings)));

  const data = await api(`autopsy?id=${id}`), m = data.match;
  title.textContent = data.decided ? `${m.win ? 'La ganaste' : 'La perdiste'} en el ${clock(data.decided)}` : m.win ? 'Se decidió en el último minuto' : 'Se escapó en el último minuto';
  const pk = data.peak.p;
  sub.textContent = m.win ? `${nameOf(m.champion)}, ${m.kills}/${m.deaths}/${m.assists}. A partir de ahí el rival no volvió a pasar del 40 %. Tu peor momento fue un ${pct(pk)} en el ${clock(data.peak.t)}.`
    : `${nameOf(m.champion)}, ${m.kills}/${m.deaths}/${m.assists}. A partir de ahí no volviste a pasar del 40 %. Tu mejor momento fue un ${pct(pk)} en el ${clock(data.peak.t)}.`;
  if (!data.decided) sub.textContent = `${nameOf(m.champion)}, ${m.kills}/${m.deaths}/${m.assists}. Según el oro, la experiencia y los objetivos, seguía abierta al final.`;

  function draw(d) {
    const val = (l, t) => l.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)).p;
    const lines = [{ points: data.series.map(p => [p.t, p.p]), color: 'var(--you)' }];
    if (d.alt) lines.push({ points: d.alt.map(p => [p.t, p.p]), color: 'var(--ghost)', dash: '7 5' });
    const endT = data.series.at(-1).t, a = data.series.at(-1).p, b = d.alt?.at(-1).p;
    const { svg } = lineChart({ height: 320, series: lines, x: [0, endT], y: [0, 1], ticks: [0, 0.25, 0.5, 0.75, 1], zero: 0.5, fmtY: pct, label: 'Probabilidad estimada de victoria de tu equipo por minuto', pad: [14, 86, 26, 52],
      onhover: (e, t) => tip.show(e, h('b', {}, pct(val(data.series, t))), ` de ganar en el ${clock(t)}`, d.alt && h('div', {}, h('b', {}, pct(val(d.alt, t))), ' sin esas muertes')),
      marks: [(X, Y) => [...data.deaths.map(x => { const y = Y(val(data.series, x.t)); return s('g', { transform: `translate(${X(x.t)} ${y})`, opacity: out.has(x.i) ? 0.35 : 1 },
        s('circle', { r: 8, fill: 'var(--bad)', stroke: 'var(--deep)', 'stroke-width': 2 }), s('path', { d: 'M-3-3L3 3M3-3L-3 3', stroke: 'var(--deep)', 'stroke-width': 2 })); }),
        s('text', { class: 'strong', x: X(endT) + 9, y: Y(a) + (b != null && b >= a ? 16 : 4) }, 'Real'), b != null && s('text', { class: 'strong', x: X(endT) + 9, y: Y(b) + (b >= a ? -8 : 18) }, 'Sin ellas')]] });
    plot.replaceChildren(svg);
    effect.className = 'soft';
    if (!d.alt) effect.textContent = data.deaths.length ? 'Cada aspa roja es una muerte tuya. La curva es una estimación a partir de oro, experiencia y objetivos.' : 'No moriste ni una vez. La curva es una estimación a partir de oro, experiencia y objetivos.';
    else { const best = d.alt.reduce((x, p, i) => (p.p - data.series[i].p > x.d ? { d: p.p - data.series[i].p, t: p.t } : x), { d: 0, t: 0 });
      effect.className = ''; effect.textContent = `Sin ${out.size === 1 ? 'esa muerte' : `esas ${out.size} muertes`}, tu equipo habría llegado a tener ${points(best.d)} más en el ${clock(best.t)}.`; }
  }
  draw(data);
  list.replaceChildren(...data.deaths.map(x => h('li', {}, h('label', {},
    h('input', { type: 'checkbox', onchange: async e => { e.target.checked ? out.add(x.i) : out.delete(x.i); const now = [...out].join(); const r = await api(`autopsy?id=${id}&without=${now}`); if (now === [...out].join()) draw(r); } }),
    h('span', { class: 'time' }, clock(x.t)),
    h('span', {}, `${nameOf(x.by)}${x.with ? ` y ${x.with} más` : ', solo,'} en ${x.zone ?? 'el mapa'}`, h('br'),
      h('span', { class: 'soft small' }, [x.purse >= 1300 && `Llevabas ${x.purse.toLocaleString('es')} de oro sin gastar.`, x.gave && `Después cayó ${THING[x.gave]}.`].filter(Boolean).join(' ') || `Entregó ${x.gold} de oro.`)),
    h('span', { class: 'soft small' }, `−${points(x.cost)}`)))));
  if (!data.deaths.length) list.append(h('li', {}, 'Nada que borrar.'));
  swings.replaceChildren(...data.swings.map(w => h('div', { class: 'swing' }, h('h3', {}, `Del ${clock(w.from)} al ${clock(w.to)}: de ${pct(w.before)} a ${pct(w.after)}`),
    h('ul', {}, w.events.map(e => h('li', { class: e.me ? 'me' : '' }, h('span', { class: 'time' }, clock(e.t)), h('span', {}, names(e.text), h('span', { class: 'soft' }, e.ours ? ', a favor' : ', en contra')))), !w.events.length && h('li', { class: 'soft' }, 'Sin jugadas destacadas: la diferencia vino del farmeo.')))));
  if (!data.swings.length) swings.append(h('p', {}, 'Ningún minuto movió la partida más de 3 puntos. Se decidió poco a poco.'));
}
const names = t => { const m = t.match(/^(\S+) mata a (\S+)$/); return m ? `${nameOf(m[1])} mata a ${nameOf(m[2])}` : t; };
