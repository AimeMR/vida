import { BarChart2, ChevronDown } from 'lucide-react';

import type { TipusGrafic } from '@/api/types';
import { DropdownMenu, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { TEXTOS_COMU } from '@/theme/textos/comu';

const TOTS_TIPUS: readonly TipusGrafic[] = [
  'barres',
  'barres_agrupades',
  'linia',
  'area',
  'pastis',
  'dispersio',
  'bombolla',
  'caixa',
  'histograma',
  'piramide',
  'treemap',
  'dendrograma',
  'marimekko',
  'kpi',
  'mapa',
  'taula',
];

export function VizSelector({
  value,
  onChange,
  side = 'top',
}: {
  value: TipusGrafic | null;
  onChange: (next: TipusGrafic | null) => void;
  side?: 'top' | 'bottom';
}) {
  return (
    <DropdownMenu
      side={side}
      trigger={
        <button
          type="button"
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          title={TEXTOS_COMU.vizSelector.etiqueta}
        >
          <BarChart2 className="h-3.5 w-3.5" />
          <span>{value ? TEXTOS_COMU.tipusGrafic[value] : TEXTOS_COMU.vizSelector.automatic}</span>
          <ChevronDown className="h-3 w-3 opacity-60" />
        </button>
      }
    >
      {(close) => (
        <div className="max-h-40 overflow-y-auto">
          <DropdownMenuItem
            onClick={() => {
              onChange(null);
              close();
            }}
            className={`py-1.5 ${value === null ? 'bg-[var(--bg-user-bubble)] font-bold' : ''}`}
          >
            {TEXTOS_COMU.vizSelector.automatic}
          </DropdownMenuItem>
          {TOTS_TIPUS.map((tipus) => (
            <DropdownMenuItem
              key={tipus}
              onClick={() => {
                onChange(tipus);
                close();
              }}
              className={`py-1.5 ${value === tipus ? 'bg-[var(--bg-user-bubble)] font-bold' : ''}`}
            >
              {TEXTOS_COMU.tipusGrafic[tipus]}
            </DropdownMenuItem>
          ))}
        </div>
      )}
    </DropdownMenu>
  );
}
