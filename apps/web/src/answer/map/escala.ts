// Escala de color del mapa: 5 classes per quantils per a coropleta/comparativa (docs/06, «Modos»)
// i degradat continu multi-parada per al mode Relleu 3D. És presentació (com es pinta cada valor
// que ja ve del backend), no un càlcul de dades noves.

/** Fons blau marí per contrastar clarament la costa, les illes i els territoris. */
export const FONS_MAR_BLAU_MARI = '#0f2544';

/** Fons blau marí profund en mode fosc. */
export const FONS_MAR_FOSC = '#0a1628';

/** Color neutre de terra per a territoris sense dada sobre el fons blau marí. */
export const TERRA_SENSE_DADA = '#d4dde8';

/** Color neutre de terra per a territoris sense dada en mode fosc. */
export const TERRA_SENSE_DADA_FOSC = '#334155';

/** Color de terra fosca en mode calor perquè els punts groc→vermell destaquin amb nitidesa. */
export const TERRA_CALOR = '#1b3459';

/** Paleta d'alt contrast (5 colors clarament diferenciats) per al mode Normal i Comparativa. */
export const PALETA_MAPA_NORMAL: readonly string[] = [
  '#38bdf8', // blau cel viu
  '#34d399', // verd maragda
  '#facc15', // groc daurat
  '#fb923c', // taronja intens
  '#ef4444', // vermell fort
];

/**
 * Rampa degradada contínua per al mode Relleu 3D (9 parades riques en matís i lluminositat)
 * perquè cada comarca o territori tingui un to diferenciat segons el seu valor exacte.
 */
export const RAMPA_RELLEU_3D: readonly string[] = [
  '#1d4ed8', // blau cobalt profund
  '#0284c7', // blau oceà
  '#06b6d4', // cian viu
  '#10b981', // maragda
  '#84cc16', // verd llima càlid
  '#eab308', // groc daurat
  '#f97316', // taronja intens
  '#ef4444', // vermell coral
  '#b91c1c', // carmesí profund
];

/** Rampa tèrmica groc → taronja → vermell fort per al mapa de calor i la seva llegenda. */
export const RAMPA_MAPA_CALOR: readonly string[] = [
  '#fef08a',
  '#facc15',
  '#fb923c',
  '#ef4444',
  '#991b1b',
];

export interface EscalaMapa {
  min: number;
  max: number;
  /** Talls ascendents i sense repetits entre classes (com a molt 4). */
  talls: number[];
  colors: readonly string[];
}

function quantil(ordenats: number[], q: number): number {
  const pos = (ordenats.length - 1) * q;
  const baix = Math.floor(pos);
  const alt = Math.ceil(pos);
  const a = ordenats[baix] ?? 0;
  const b = ordenats[alt] ?? a;
  return a + (b - a) * (pos - baix);
}

export function crearEscala(valors: number[], colors: readonly string[]): EscalaMapa | null {
  const ordenats = valors.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!ordenats.length) return null;
  const min = ordenats[0] ?? 0;
  const max = ordenats[ordenats.length - 1] ?? min;
  const talls: number[] = [];
  for (let i = 1; i < colors.length; i += 1) {
    const tall = quantil(ordenats, i / colors.length);
    if (tall > min && (talls.length === 0 || tall > (talls[talls.length - 1] ?? -Infinity))) {
      talls.push(tall);
    }
  }
  return { min, max, talls, colors: colors.slice(0, talls.length + 1) };
}

/** Expressió `step` de MapLibre sobre la propietat `valor` (amb fallback segur si tots els valors són iguals). */
export function expressioColor(escala: EscalaMapa, senseValor: string): unknown[] {
  const primerColor = escala.colors[0] ?? senseValor;
  if (escala.talls.length === 0) {
    return ['case', ['has', 'valor'], primerColor, senseValor];
  }
  const step: unknown[] = ['step', ['get', 'valor'], primerColor];
  escala.talls.forEach((tall, i) => {
    step.push(tall, escala.colors[i + 1] ?? primerColor);
  });
  return ['case', ['has', 'valor'], step, senseValor];
}

/**
 * Normalitza `valor` a `[floor, 1]` seguint els talls per quantils (estrictament ascendents)
 * perquè tant el mapa de calor com el relleu 3D siguin visibles fins i tot amb dades molt dispars.
 * Territoris sense dada retornen 0.
 */
export function expressioNivellQuantil(escala: EscalaMapa, floor: number): unknown[] {
  if (escala.max <= escala.min) {
    return ['case', ['has', 'valor'], Math.max(floor, 0.65), 0];
  }
  const punts: number[] = [escala.min];
  for (const tall of escala.talls) {
    if (tall > (punts[punts.length - 1] ?? -Infinity) && tall < escala.max) {
      punts.push(tall);
    }
  }
  punts.push(escala.max);

  const interp: unknown[] = ['interpolate', ['linear'], ['get', 'valor']];
  const ultim = punts.length - 1;
  punts.forEach((p, idx) => {
    const ratio = ultim > 0 ? idx / ultim : 1;
    const out = floor + (1 - floor) * ratio;
    interp.push(p, Number(out.toFixed(4)));
  });
  return ['case', ['has', 'valor'], interp, 0];
}

/**
 * Expressió de degradat continu específica per al mode Relleu 3D (`extrusio`).
 * Interpola linealment sobre el nivell normalitzat per quantils amb una modulació subtil i
 * determinista per `codi` (`contrast_codi`, en [-0.036, +0.036]) per distingir territoris contigus
 * fins i tot quan comparteixen valors molt propers.
 */
export function expressioColorDegradat(
  escala: EscalaMapa,
  senseValor: string,
  campContrast = 'contrast_codi',
): unknown[] {
  const nivellBase = expressioNivellQuantil(escala, 0);
  const posicio = [
    'min',
    1,
    ['max', 0, ['+', nivellBase, ['coalesce', ['get', campContrast], 0]]],
  ];

  const interp: unknown[] = ['interpolate', ['linear'], posicio];
  const darrer = RAMPA_RELLEU_3D.length - 1;
  RAMPA_RELLEU_3D.forEach((color, idx) => {
    interp.push(Number((idx / darrer).toFixed(4)), color);
  });

  return ['case', ['has', 'valor'], interp, senseValor];
}

/**
 * Modulació determinista molt subtil basada en el codi territorial (en `[-amplitud, +amplitud]`)
 * per diferenciar visualment polígons adjacents amb valors quasi idèntics al relleu 3D.
 */
export function contrastDeterministaCodi(codi: string, amplitud = 0.036): number {
  let hash = 2166136261;
  for (let i = 0; i < codi.length; i += 1) {
    hash ^= codi.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bucket = ((hash >>> 0) % 7) - 3; // {-3, -2, -1, 0, +1, +2, +3}
  return Number(((bucket / 3) * amplitud).toFixed(4));
}

/** Rangs de la llegenda discreta (mode Normal i Comparativa), un per color. */
export function rangsLlegenda(
  escala: EscalaMapa,
): Array<{ color: string; des: number; fins: number }> {
  const vores = [escala.min, ...escala.talls, escala.max];
  return escala.colors.map((color, i) => ({
    color,
    des: vores[i] ?? escala.min,
    fins: vores[i + 1] ?? escala.max,
  }));
}
