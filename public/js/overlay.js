import { h, clock, signed } from './ui.js';
const strip = document.getElementById('strip');
const unit = (v, one, many) => (Math.abs(v) === 1 ? one : many);
new EventSource('/api/events').addEventListener('live', e => {
  const l = JSON.parse(e.data);
  if (!l) return strip.replaceChildren(h('span', {}, 'Esperando a que empiece una partida'));
  if (!l.gap) return strip.replaceChildren(h('span', {}, 'Aún no tienes fantasma: descarga partidas primero'));
  const cell = (v, good, text) => [h('b', { class: v ? (good ? 'up' : 'down') : '' }, signed(v)), h('span', {}, text)];
  strip.replaceChildren(h('b', {}, clock(l.t)), ...cell(l.gap.cs, l.gap.cs > 0, unit(l.gap.cs, 'súbdito', 'súbditos')), ...cell(l.gap.level, l.gap.level > 0, unit(l.gap.level, 'nivel', 'niveles')), ...cell(l.gap.deaths, l.gap.deaths < 0, unit(l.gap.deaths, 'muerte', 'muertes')));
});
