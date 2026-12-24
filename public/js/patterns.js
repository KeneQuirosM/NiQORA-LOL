import { h, s, api, pct, day, icon, nameOf, rift } from './ui.js';

const LEVEL = { strong: p => `Muy probable: ${pct(Math.min(0.99, p.sure))} de seguridad`, hint: p => `Indicio: ${pct(p.sure)} de seguridad`, none: () => 'No se ve en tus partidas', nodata: () => 'Faltan partidas para saberlo' };

export async function patternsView(root) {
  const [data, pacts] = await Promise.all([api('patterns'), api('pacts')]);
  const found = data.patterns.filter(p => p.strength === 'strong').length;
  const row = (r, hot) => [h('span', {}, r.label), h('div', { class: 'track' }, h('div', { class: `fill ${hot ? 'hot' : ''}`, style: { width: r.n ? `${(r.k / r.n) * 100}%` : '0' } })), h('span', {}, h('b', {}, r.n ? pct(r.k / r.n) : '–'), h('br'), h('span', { class: 'soft small' }, `${r.k} de ${r.n}`))];
  const side = h('div', {});
  root.append(h('h1', {}, found ? 'Lo que se repite cuando pierdes' : 'Aún no hay un patrón claro'), h('p', { class: 'soft', style: { marginTop: '10px' } }, `Sale de tus ${data.n} partidas guardadas. Son asociaciones, no causas: perder también provoca más muertes. Al mirar seis patrones a la vez, alguno puede aparecer por azar.`),
    h('div', { class: 'split' }, h('div', {}, data.patterns.map(p => h('section', { class: 'pattern' }, h('h2', {}, p.strength === 'strong' || p.strength === 'hint' ? p.title : `¿${p.title}?`), h('p', { class: p.strength === 'strong' ? 'sure' : 'soft' }, LEVEL[p.strength](p)),
      p.strength !== 'nodata' && h('div', { class: 'rates', role: 'group', 'aria-label': p.metric }, row(p.a, p.strength === 'strong' || p.strength === 'hint'), row(p.b, false)), h('p', { class: 'soft small' }, `${p.metric}. ${p.explain}`)))), side));
  const drawPact = v => pactBox(v, data.patterns, next => side.firstChild.replaceWith(drawPact(next)));
  side.append(drawPact(pacts), h('h2', {}, 'Dónde mueres'), h('p', { class: 'soft small', style: { margin: '8px 0 14px' } }, data.map.zones.length ? `Sobre todo en ${data.map.zones.slice(0, 2).map(z => `${z.zone} (${z.n})`).join(' y ')}. Tu base está siempre abajo a la izquierda.` : 'Sin muertes registradas.'),
    h('div', { class: 'heat' }, rift(data.map.points.map(([x, y]) => s('circle', { class: 'hit', cx: x, cy: y, r: 190 })))));
}

function pactBox({ all, active }, patterns, redraw) {
  const err = h('p', { class: 'error', role: 'alert' }), titles = new Map(all.map(p => [p.id, p.title]));
  const send = b => api('pacts', b).then(redraw, e => { err.textContent = e.message; });
  if (active) return h('section', { class: 'pact' }, h('h2', {}, active.done ? 'Pacto cumplido' : active.extreme ? 'Pacto extremo en marcha' : 'Tu pacto'),
    h('ul', { style: { margin: '12px 0 0', paddingLeft: '20px' } }, active.ids.map(i => h('li', {}, titles.get(i)))),
    h('div', { class: 'links', role: 'img', 'aria-label': `Racha de ${active.streak} de ${active.goal}` }, Array.from({ length: active.goal }, (_, i) => h('i', { class: i < active.streak ? 'on' : '' }))),
    h('p', { class: 'small' }, active.done ? 'Llegaste a cinco. Puedes seguir o firmar otro.' : `Racha de ${active.streak} de ${active.goal}. ${active.extreme ? 'Un fallo la devuelve a cero.' : 'Un fallo resta uno.'}`),
    active.log.length ? h('ol', { class: 'log' }, active.log.slice(-6).reverse().map(l => h('li', {}, icon(l.champion, 'xs'), h('span', {}, `${day(l.start)}, ${nameOf(l.champion)}: `, h('strong', {}, l.broken.length ? 'roto' : 'cumplido'))))) : h('p', { class: 'soft small', style: { margin: '10px 0' } }, 'Se comprobará solo en tu próxima partida descargada.'),
    h('button', { type: 'button', onclick: () => send({ ids: [] }) }, 'Dejar el pacto'), err);
  const worst = patterns.find(p => p.strength === 'strong')?.pact, picked = new Set(worst ? [worst] : []);
  const extreme = h('input', { type: 'checkbox' });
  return h('section', { class: 'pact' }, h('h2', {}, 'Firma un pacto'), h('p', { class: 'small', style: { margin: '10px 0' } }, 'Elige qué vas a cumplir en cinco partidas. NIQORA lo comprueba con los datos de cada una.'),
    all.map(p => h('label', {}, h('input', { type: 'checkbox', checked: picked.has(p.id), onchange: e => { e.target.checked ? picked.add(p.id) : picked.delete(p.id); } }), h('span', {}, p.title, p.id === worst && h('span', { class: 'soft small' }, ' (tu patrón más claro)')))),
    h('label', { style: { marginTop: '8px', fontWeight: 700 } }, extreme, h('span', {}, 'Modo extremo: tres pactos a la vez y un fallo lo borra todo')),
    h('button', { type: 'button', class: 'main', style: { marginTop: '14px' }, onclick: () => (picked.size ? send({ ids: [...picked], extreme: extreme.checked }) : (err.textContent = 'Marca al menos un pacto.')) }, 'Firmar el pacto'), err);
}
