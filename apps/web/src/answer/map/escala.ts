// Escala de color del mapa: 5 classes per quantils (docs/06, «Modos»). És presentació (en quina
// classe cau cada valor que ja ve del backend), no un càlcul de dades noves.

/** Fons blau marí per contrastar clarament la costa, les illes i els territoris. */
export const FONS_MAR_BLAU_MARI = '#0f2544';

/** Color neutre de terra per a territoris sense dada sobre el fons blau marí. */
export const TERRA_SENSE_DADA = '#d4dde8';

/** Color de terra fosca en mode calor perquè els punts groc→vermell destaquin amb nitidesa. */
export const TERRA_CALOR = '#1b3459';

/** Paleta d'alt contrast (5 colors clarament diferenciats) per al mode Normal i Relleu 3D. */
export const PALETA_MAPA_NORMAL: readonly string[] = [
  '#38bdf8', // blau cel viu
  '#34d399', // verd maragda
  '#facc15', // groc daurat
  '#fb923c', // taronja intens
  '#ef4444', // vermell fort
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

/** Rangs de la llegenda, un per color. */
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
