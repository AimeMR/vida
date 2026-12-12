import type { ReferenciaGrafic } from '@/answer/chartFactory/shared';
import type { Comprovacio } from '@/api/types';
import { formatDecimal, formatEnter } from '@/theme/format';
import { TEXTOS_COMPROVACIO } from '@/theme/textos/comprovacio';

/** El text sense l'etiqueta que el backend posa al davant («**No és correcte.** …»). */
export function textSenseEtiqueta(text: string, comprovacio: Comprovacio): string {
  const etiqueta = TEXTOS_COMPROVACIO.veredicte[comprovacio.veredicte];
  const prefix = `**${etiqueta}.**`;
  return text.startsWith(prefix) ? text.slice(prefix.length).trimStart() : text;
}

/** «2 milions», «100.000», «14.000 €»: la xifra afirmada tal com es diria. */
function formatAfirmat(valor: number, unitat: string | null | undefined): string {
  const euros = unitat === '€' || unitat === 'euros' ? ' €' : '';
  if (unitat === '%' || unitat === 'percentatge') return `${formatDecimal(valor)} %`;
  if (Math.abs(valor) >= 1_000_000) {
    const milions = valor / 1_000_000;
    return `${formatDecimal(milions)} ${milions === 1 ? 'milió' : 'milions'}${euros}`;
  }
  return `${formatEnter(valor)}${euros}`;
}

/** La línia de referència (A30): només a `valor`; a `comparacio` la xifra és una raó. */
export function referenciaDe(c: Comprovacio | null | undefined): ReferenciaGrafic | null {
  if (!c || c.tipus !== 'valor' || c.valor_afirmat == null) return null;
  return {
    valor: c.valor_afirmat,
    etiqueta: `${TEXTOS_COMPROVACIO.dit}: ${formatAfirmat(c.valor_afirmat, c.unitat)}`,
  };
}
