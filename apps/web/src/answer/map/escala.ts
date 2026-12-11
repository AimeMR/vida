// Escala de color del mapa: 5 classes per quantils (docs/06, «Modos»). És presentació (en quina
// classe cau cada valor que ja ve del backend), no un càlcul de dades noves.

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

/** Expressió `step` de MapLibre sobre la propietat `valor`. */
export function expressioColor(escala: EscalaMapa, senseValor: string): unknown[] {
  const step: unknown[] = ['step', ['get', 'valor'], escala.colors[0]];
  escala.talls.forEach((tall, i) => {
    step.push(tall, escala.colors[i + 1]);
  });
  return ['case', ['has', 'valor'], step, senseValor];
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
