// Rasgos de campeones: criterio editorial propio de NIQORA, no estadística ni dato de Riot.
// Formato: Id de Data Dragon | roles (T J M B S, el primero es el principal) | daño (P M H) | 10 dígitos 0-3:
// engage, peel, poke, frontline, dive, cc, dps sostenido, early, late, movilidad
const TABLE = `
Aatrox|T|P|1001112211
Ahri|M|M|1110221113
Akali|MT|M|0000301123
Akshan|MT|P|0010202212
Alistar|S|M|3303231211
Ambessa|TJ|P|2002222213
Amumu|JS|M|3103231121
Anivia|MS|M|0220022030
Annie|MS|M|2110221120
Aphelios|B|P|0010013130
Ashe|BS|P|2120022120
AurelionSol|M|M|1110113031
Aurora|MT|M|1110212122
Azir|M|M|1220013032
Bard|S|M|2220130122
Belveth|J|P|1001223032
Blitzcrank|S|M|3111231210
Brand|SMJ|M|0030013120
Braum|S|M|2302130211
Briar|JT|P|2001322221
Caitlyn|B|P|0130012131
Camille|TS|P|2101321133
Cassiopeia|MT|M|1110023130
Chogath|TJ|M|1112122120
Corki|MB|H|0020112122
Darius|T|P|1002112310
Diana|JM|M|3001322122
DrMundo|TJ|M|0003002120
Draven|B|P|0110013310
Ekko|JM|M|1101321123
Elise|JS|M|1010321301
Evelynn|J|M|1000310032
Ezreal|B|P|0020001123
Fiddlesticks|JS|M|3101232120
Fiora|T|P|0000303132
Fizz|M|M|1000321122
Galio|MS|M|3303231111
Gangplank|T|P|0121012031
Garen|T|P|1002201221
Gnar|T|P|2122122111
Gragas|TJS|M|2212231212
Graves|J|P|0011202222
Gwen|TJ|M|0001203032
Hecarim|J|P|3002321122
Heimerdinger|TMS|M|0230022210
Hwei|MS|M|1230022030
Illaoi|T|P|0002012220
Irelia|TM|P|2001323213
Ivern|J|M|1310021120
Janna|S|M|0310030121
JarvanIV|JS|P|3102321212
Jax|TJ|P|1002323132
Jayce|TM|P|0130201211
Jhin|BS|P|1130011120
Jinx|B|P|0120013030
KSante|T|P|2203131122
Kaisa|B|H|0010203132
Kalista|BS|P|2110013312
Karma|SM|M|0330021211
Karthus|JB|M|0020013030
Kassadin|M|M|0001301033
Katarina|M|M|0000303023
Kayle|T|M|0210013031
Kayn|J|P|1001312122
Kennen|TB|M|3010231121
Khazix|J|P|0000301123
Kindred|J|P|0210113132
Kled|T|P|3002322212
KogMaw|B|H|0020013030
Leblanc|M|M|0010311213
LeeSin|J|P|2101321313
Leona|S|M|3203331210
Lillia|J|M|2011123122
Lissandra|MT|M|3101331121
Lucian|BM|P|0010102312
Lulu|S|M|0310020221
Lux|SM|M|1130021120
Malphite|TJS|M|3103231120
Malzahar|MS|M|1110032120
Maokai|SJT|M|3303130120
MasterYi|J|P|0000303032
Mel|MBS|M|0220021120
Milio|S|M|0310010220
MissFortune|BS|P|1030012220
MonkeyKing|TJ|P|3002321122
Mordekaiser|TJ|M|1002212220
Morgana|SJM|M|1320031110
Naafiri|JM|P|1001311122
Nami|S|M|2320031220
Nasus|TJ|P|0103022030
Nautilus|S|M|3303331210
Neeko|MS|M|3110231121
Nidalee|J|M|0130201303
Nilah|B|P|2001213032
Nocturne|J|P|2001322121
Nunu|J|M|2203121211
Olaf|JT|P|1002203311
Orianna|M|M|2220022030
Ornn|T|M|3203131120
Pantheon|SJMT|P|2101321310
Poppy|JST|P|1303131211
Pyke|S|P|3000331213
Qiyana|JM|P|2000321122
Quinn|T|P|0110201212
Rakan|S|M|3300331113
Rammus|J|M|3103332111
RekSai|J|P|2002321212
Rell|S|M|3303230111
Renata|S|M|1320021110
Renekton|T|P|1002321311
Rengar|JT|P|0000301122
Riven|T|P|1101312123
Rumble|TJM|M|1021012210
Ryze|MT|M|1010023031
Samira|B|P|2000203122
Sejuani|J|M|3203131121
Senna|SB|P|0221013030
Seraphine|SBM|M|2220022030
Sett|TS|P|2103122210
Shaco|JS|H|0010211211
Shen|TS|M|2303131111
Shyvana|JT|H|2002212121
Singed|T|M|1102122120
Sion|TS|P|3113130020
Sivir|B|P|1120013031
Skarner|JT|P|3103131110
Smolder|BM|P|0020013031
Sona|S|M|2320022030
Soraka|S|M|0320011120
Swain|SMB|M|1112122120
Sylas|MJ|M|1001321122
Syndra|MB|M|1120121130
TahmKench|TS|M|1303121220
Taliyah|JM|M|1120122121
Talon|MJ|P|0000301213
Taric|S|M|1302031020
Teemo|TS|M|0120012121
Thresh|S|M|3310231211
Tristana|BM|P|0010203222
Trundle|TJ|P|0102012210
Tryndamere|T|P|0000303132
TwistedFate|MT|M|2130032121
Twitch|BJ|P|0010103031
Udyr|JT|H|1103222211
Urgot|T|P|1012122220
Varus|BM|H|2030022120
Vayne|BT|P|0110213032
Veigar|MBS|M|1120031030
Velkoz|SM|M|0130022030
Vex|M|M|2110221120
Vi|J|P|3002331111
Viego|J|P|1001213122
Viktor|M|M|1120022030
Vladimir|MT|M|1001113031
Volibear|TJ|H|2003321211
Warwick|JT|H|2002322211
Xayah|B|P|0220013131
Xerath|MS|M|0130022030
XinZhao|JS|P|2102321311
Yasuo|MTB|P|2101223033
Yone|MT|P|3001323033
Yorick|T|P|0112012120
Yunara|B|P|0010013031
Yuumi|S|M|0310010030
Zaahen|TJ|P|1002213122
Zac|JST|M|3203231122
Zed|MJ|P|0010301123
Zeri|B|P|0010013032
Ziggs|BM|M|0130011121
Zilean|SM|M|1310020020
Zoe|MS|M|0130221122
Zyra|SJ|M|1220032120
`;

export const TRAITS = ['engage', 'peel', 'poke', 'front', 'dive', 'cc', 'dps', 'early', 'late', 'mobility'];
export const ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
export const ROLE_NAMES = { TOP: 'Top', JUNGLE: 'Jungla', MIDDLE: 'Mid', BOTTOM: 'Bot', UTILITY: 'Soporte' };
const ROLE_OF = { T: 'TOP', J: 'JUNGLE', M: 'MIDDLE', B: 'BOTTOM', S: 'UTILITY' };

const parse = line => {
  const [id, roles, dmg, digits] = line.split('|');
  return { id, roles: [...roles].map(r => ROLE_OF[r]), dmg, ...Object.fromEntries(TRAITS.map((t, i) => [t, +digits[i]])) };
};
export const BASE = new Map(TABLE.trim().split('\n').map(l => { const c = parse(l); return [c.id, c]; }));

/** Campeón que NIQORA aún no conoce: se estima con las etiquetas de Data Dragon y se marca como tal. */
export function estimate(dd) {
  const tag = t => (dd.tags ?? []).includes(t);
  const ranged = (dd.stats?.attackrange ?? 500) > 300;
  const roles = tag('Support') ? ['UTILITY'] : tag('Marksman') ? ['BOTTOM'] : tag('Mage') ? ['MIDDLE'] : tag('Assassin') ? ['MIDDLE', 'JUNGLE'] : ['TOP', 'JUNGLE'];
  return {
    id: dd.id, roles, estimated: true,
    dmg: (dd.info?.magic ?? 0) > (dd.info?.attack ?? 0) ? 'M' : 'P',
    engage: tag('Tank') ? 2 : 1, peel: tag('Support') ? 2 : 0, poke: ranged && tag('Mage') ? 2 : 0,
    front: tag('Tank') ? 3 : tag('Fighter') ? 2 : 0, dive: tag('Assassin') ? 3 : tag('Fighter') ? 2 : 0,
    cc: tag('Tank') || tag('Support') ? 2 : 1, dps: tag('Marksman') ? 3 : 1,
    early: 1, late: tag('Marksman') || tag('Mage') ? 2 : 1, mobility: tag('Assassin') ? 2 : 1,
  };
}

/** Une la tabla propia con Data Dragon (nombre localizado e id numérico). Sin Data Dragon funciona igual, sin iconos. */
export function buildRoster(ddragon) {
  const roster = new Map();
  if (!ddragon) {
    for (const c of BASE.values()) roster.set(c.id, { ...c, name: c.id.replace(/([a-z])([A-Z])/g, '$1 $2') });
    return roster;
  }
  for (const dd of Object.values(ddragon)) roster.set(dd.id, { ...(BASE.get(dd.id) ?? estimate(dd)), name: dd.name, key: +dd.key });
  return roster;
}

/** match-v5 escribe algún id distinto a Data Dragon (el caso conocido es FiddleSticks). */
export const canonicalId = (roster, id) => {
  if (roster.has(id)) return id;
  const low = String(id).toLowerCase();
  for (const k of roster.keys()) if (k.toLowerCase() === low) return k;
  return id;
};
