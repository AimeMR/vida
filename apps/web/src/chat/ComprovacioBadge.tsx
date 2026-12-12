import { Check, CircleHelp, Equal, X } from 'lucide-react';

import type { Comprovacio, Veredicte } from '@/api/types';
import { formatDecimal, formatEnter } from '@/theme/format';
import { TEXTOS_COMPROVACIO } from '@/theme/textos/comprovacio';

const ESTIL: Record<Veredicte, { icona: typeof Check; color: string }> = {
  cert: { icona: Check, color: 'var(--veredicte-cert)' },
  aproximat: { icona: Equal, color: 'var(--veredicte-aproximat)' },
  fals: { icona: X, color: 'var(--veredicte-fals)' },
  no_comprovable: { icona: CircleHelp, color: 'var(--text-secondary)' },
};

function formatValor(valor: number, unitat: string | null | undefined): string {
  if (unitat === 'vegades') return `${formatDecimal(valor)} ${TEXTOS_COMPROVACIO.vegades}`;
  if (unitat === '%' || unitat === 'percentatge') return `${formatDecimal(valor)} %`;
  if (unitat === '€' || unitat === 'euros') return `${formatEnter(valor)} €`;
  return Number.isInteger(valor) ? formatEnter(valor) : formatDecimal(valor);
}

function diferencia(c: Comprovacio): string | null {
  if (c.diferencia_punts != null) {
    const signe = c.diferencia_punts > 0 ? '+' : '';
    return `${signe}${formatDecimal(c.diferencia_punts)} ${TEXTOS_COMPROVACIO.punts}`;
  }
  if (c.diferencia_pct != null) {
    const signe = c.diferencia_pct > 0 ? '+' : '';
    return `${signe}${formatDecimal(c.diferencia_pct)} %`;
  }
  return null;
}

/** Etiqueta del veredicte i la línia «Dit · Real · diferència · any · font» (A29). */
export function ComprovacioBadge({ comprovacio }: { comprovacio: Comprovacio }) {
  const { icona: Icona, color } = ESTIL[comprovacio.veredicte];
  const parts: string[] = [];
  if (comprovacio.valor_afirmat != null) {
    parts.push(
      `${TEXTOS_COMPROVACIO.dit}: ${formatValor(comprovacio.valor_afirmat, comprovacio.unitat)}`,
    );
  }
  if (comprovacio.valor_real != null) {
    const any = comprovacio.any != null ? ` (${comprovacio.any})` : '';
    parts.push(
      `${TEXTOS_COMPROVACIO.real}: ${formatValor(comprovacio.valor_real, comprovacio.unitat)}${any}`,
    );
  }
  const dif = diferencia(comprovacio);
  if (dif) parts.push(dif);
  if (comprovacio.font) parts.push(`${TEXTOS_COMPROVACIO.font}: ${comprovacio.font}`);

  return (
    <div className="flex flex-col gap-1.5">
      <span
        className="inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold"
        style={{
          color,
          borderColor: `color-mix(in srgb, ${color} 40%, transparent)`,
          backgroundColor: `color-mix(in srgb, ${color} 12%, transparent)`,
        }}
      >
        <Icona className="h-3.5 w-3.5" aria-hidden />
        {TEXTOS_COMPROVACIO.veredicte[comprovacio.veredicte]}
      </span>
      {parts.length > 0 ? (
        <p className="text-xs text-[var(--text-secondary)]">{parts.join(' · ')}</p>
      ) : null}
      {comprovacio.motiu ? (
        <p className="text-xs italic text-[var(--text-secondary)]">{comprovacio.motiu}</p>
      ) : null}
    </div>
  );
}
