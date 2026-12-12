import type { ReferenciaGrafic } from '@/answer/chartFactory/shared';
import type { Comprovacio } from '@/api/types';
import { formatDecimal, formatEnter } from '@/theme/format';
import { TEXTOS_COMPROVACIO } from '@/theme/textos/comprovacio';

/** El texto sin la etiqueta que el backend pone delante («**No és correcte.** …»). */
export function textSenseEtiqueta(text: string, comprovacio: Comprovacio): string {
  const etiqueta = TEXTOS_COMPROVACIO.veredicte[comprovacio.veredicte];
  const prefix = `**${etiqueta}.**`;
  return text.startsWith(prefix) ? text.slice(prefix.length).trimStart() : text;
}

/** «2 milions», «100.000», «14.000 €»: la cifra afirmada tal como se diría. */
function formatAfirmat(valor: number, unitat: string | null | undefined): string {
  const euros = unitat === '€' || unitat === 'euros' ? ' €' : '';
  if (unitat === '%' || unitat === 'percentatge') return `${formatDecimal(valor)} %`;
  if (Math.abs(valor) >= 1_000_000) {
    const milions = valor / 1_000_000;
    return `${formatDecimal(milions)} ${milions === 1 ? 'milió' : 'milions'}${euros}`;
  }
  return `${formatEnter(valor)}${euros}`;
}

/** La línea de referencia (A30): solo en `valor`; en `comparacio` la cifra es una razón. */
export function referenciaDe(c: Comprovacio | null | undefined): ReferenciaGrafic | null {
  if (!c || c.tipus !== 'valor' || c.valor_afirmat == null) return null;
  return {
    valor: c.valor_afirmat,
    etiqueta: `${TEXTOS_COMPROVACIO.dit}: ${formatAfirmat(c.valor_afirmat, c.unitat)}`,
  };
}
