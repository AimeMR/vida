import {
  ChartArea,
  ChartCandlestick,
  ChartColumn,
  ChartColumnIncreasing,
  ChartColumnStacked,
  ChartLine,
  ChartPie,
  ChartScatter,
  CircleDot,
  Gauge,
  GitFork,
  LayoutDashboard,
  LayoutGrid,
  type LucideIcon,
  Map as MapIcon,
  Pyramid,
  Table2,
} from 'lucide-react';

import type { TipusGrafic } from '@/api/types';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { TEXTOS_COMU } from '@/theme/textos/comu';

import { MAX_ICONES_HISTORIAL } from './graficsConversa';

const ICON_BY_TIPUS: Record<TipusGrafic, LucideIcon> = {
  barres: ChartColumn,
  barres_agrupades: ChartColumnStacked,
  linia: ChartLine,
  area: ChartArea,
  pastis: ChartPie,
  dispersio: ChartScatter,
  bombolla: CircleDot,
  caixa: ChartCandlestick,
  histograma: ChartColumnIncreasing,
  piramide: Pyramid,
  treemap: LayoutGrid,
  dendrograma: GitFork,
  marimekko: LayoutDashboard,
  kpi: Gauge,
  mapa: MapIcon,
  taula: Table2,
};

export function ChartTypeIcon({
  tipus,
  className = 'h-3.5 w-3.5',
}: {
  tipus: TipusGrafic;
  className?: string;
}) {
  const Icon = ICON_BY_TIPUS[tipus];
  return <Icon className={className} aria-hidden="true" />;
}

export function ChartTypeIconsStrip({
  tipus,
  className,
}: {
  tipus: readonly TipusGrafic[];
  className?: string;
}) {
  if (tipus.length === 0) return null;

  const teMes = tipus.length > MAX_ICONES_HISTORIAL;
  const visibles = teMes ? tipus.slice(0, MAX_ICONES_HISTORIAL) : tipus;
  const restants = teMes ? tipus.slice(MAX_ICONES_HISTORIAL) : [];
  const restantsLabels = restants.map((t) => TEXTOS_COMU.tipusGrafic[t]).join(', ');

  return (
    <div className={cn('flex items-center gap-1', className)}>
      {visibles.map((t) => (
        <Tooltip key={t} portal side="top" align="start" content={TEXTOS_COMU.tipusGrafic[t]}>
          <span
            className="inline-flex h-5 w-5 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            aria-label={TEXTOS_COMU.tipusGrafic[t]}
          >
            <ChartTypeIcon tipus={t} className="h-3 w-3" />
          </span>
        </Tooltip>
      ))}
      {teMes ? (
        <Tooltip
          portal
          side="top"
          align="start"
          content={`${TEXTOS_COMU.graficsConversa.tambeTipus} ${restantsLabels}`}
        >
          <span
            className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-user-bubble)] px-1 text-[10px] font-bold leading-none text-[var(--text-primary)]"
            aria-label={`${TEXTOS_COMU.graficsConversa.tambeTipus} ${restantsLabels}`}
          >
            +
          </span>
        </Tooltip>
      ) : null}
    </div>
  );
}
