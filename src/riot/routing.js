// platform = servidor; region = clúster de match-v5; account-v1 no tiene clúster "sea".
const R = { euw1: 'europe', eun1: 'europe', tr1: 'europe', ru: 'europe', me1: 'europe', na1: 'americas', br1: 'americas', la1: 'americas', la2: 'americas',
  kr: 'asia', jp1: 'asia', oc1: 'sea', sg2: 'sea', tw2: 'sea', vn2: 'sea' };
export const PLATFORMS = { euw1: 'Europa Oeste', eun1: 'Europa Nórdica y Este', la1: 'Latinoamérica Norte', la2: 'Latinoamérica Sur', na1: 'Norteamérica', br1: 'Brasil',
  kr: 'Corea', jp1: 'Japón', oc1: 'Oceanía', tr1: 'Turquía', ru: 'Rusia', me1: 'Oriente Medio', sg2: 'Sudeste Asiático', tw2: 'Taiwán', vn2: 'Vietnam' };
export const regionOf = p => R[p];
export const accountRegionOf = p => (R[p] === 'sea' ? 'asia' : R[p]);
