import type { ChartSpec } from '@/api/types';
import { formatValor } from '@/theme/format';

import type { ReferenciaGrafic } from './chartFactory/shared';

export function KpiView({
  spec,
  referencia = null,
}: {
  spec: ChartSpec;
  /** Modo comprobador (A30): el valor que afirma el usuario, debajo de la cifra real. */
  referencia?: ReferenciaGrafic | null;
}) {
  const firstRow = spec.dades.files[0] ?? {};
  const measures =
    spec.codificacio.y && spec.codificacio.y.length > 0
      ? spec.codificacio.y
      : spec.dades.columnes.slice(0, 3);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {measures.map((camp, idx) => {
        const value = firstRow[camp.camp] ?? null;
        const accentBg =
          idx === 0
            ? 'bg-[var(--amber-bg)]/50'
            : idx === 1
              ? 'bg-[var(--mint-bg)]/50'
              : 'bg-[var(--sky-bg)]/50';

        return (
          <div
            key={camp.camp}
            className={`rounded-[18px] border border-[var(--border-subtle)] p-4 ${accentBg}`}
          >
            <div className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              {camp.etiqueta}
            </div>
            <div className="tabular-nums mt-2 text-2xl font-bold text-[var(--text-primary)]">
              {formatValor(value, camp)}
            </div>
            {referencia && idx === 0 ? (
              <div className="mt-2 w-fit border-t-2 border-dashed border-[var(--text-primary)] pt-1 text-xs font-bold text-[var(--text-secondary)]">
                {referencia.etiqueta}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
