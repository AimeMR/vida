import { Download, Maximize2, PanelRight, Table2 } from 'lucide-react';

import type { ChartSpec, Visualitzacio } from '@/api/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { useVida } from '@/state/store';
import { TEXTOS_COMU } from '@/theme/textos/comu';

export interface VizSwitcherProps {
  consultaId: string;
  visualitzacio: Visualitzacio;
  activeSpec: ChartSpec;
  showDockControls?: boolean;
  canExportImage?: boolean;
  onExportImage?: (format: 'png' | 'svg') => void;
  taulaCount?: number | null;
  taulaActiva?: boolean;
  onSelectTaula?: () => void;
  onSelectChart?: () => void;
}

function buildSpecTabLabel(spec: ChartSpec, allSpecs: ChartSpec[]): string {
  const baseLabel = TEXTOS_COMU.tipusGrafic[spec.tipus];
  const sameType = allSpecs.filter((item) => item.tipus === spec.tipus);
  if (sameType.length <= 1) {
    return baseLabel;
  }

  const qualifiers: string[] = [];

  if (spec.tipus === 'barres' || spec.tipus === 'barres_agrupades') {
    const orientacio =
      spec.opcions?.orientacio === 'horitzontal'
        ? TEXTOS_COMU.switcher.orientacioHoritzontal
        : TEXTOS_COMU.switcher.orientacioVertical;

    if (spec.tipus === 'barres_agrupades') {
      qualifiers.push(
        spec.opcions?.apilat ? TEXTOS_COMU.switcher.apilat : TEXTOS_COMU.switcher.agrupat,
      );
      qualifiers.push(orientacio);
      if (spec.codificacio.serie) {
        qualifiers.push(TEXTOS_COMU.switcher.perSerie);
      }
    } else {
      qualifiers.push(orientacio);
      const sameOrientCount = sameType.filter(
        (item) =>
          (item.opcions?.orientacio ?? 'vertical') === (spec.opcions?.orientacio ?? 'vertical'),
      ).length;
      if (sameOrientCount > 1 && !spec.opcions?.ordre) {
        qualifiers.push(TEXTOS_COMU.switcher.ordreOriginal);
      }
    }
  } else if (spec.tipus === 'area' || spec.tipus === 'linia') {
    const yCount = spec.codificacio.y?.length ?? 0;
    if (yCount === 1 && !spec.codificacio.serie) {
      qualifiers.push(TEXTOS_COMU.switcher.unaSerie);
    } else if (yCount > 1) {
      qualifiers.push(TEXTOS_COMU.switcher.multiSeries(yCount));
    }
  }

  return qualifiers.length > 0 ? `${baseLabel} (${qualifiers.join(' · ')})` : baseLabel;
}

const PILL_ACTIVE = 'bg-[var(--accent-primary)] text-[var(--accent-primary-foreground)] shadow-xs';
const PILL_INACTIVE =
  'bg-[var(--bg-sidebar)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]';

export function VizSwitcher({
  consultaId,
  visualitzacio,
  activeSpec,
  showDockControls = true,
  canExportImage = false,
  onExportImage,
  taulaCount = null,
  taulaActiva = false,
  onSelectTaula,
  onSelectChart,
}: VizSwitcherProps) {
  const canviarSpecActiva = useVida((s) => s.canviarSpecActiva);
  const obrirPanellDret = useVida((s) => s.obrirPanellDret);
  const obrirPantallaCompleta = useVida((s) => s.obrirPantallaCompleta);

  const rawSpecs = [visualitzacio.principal, ...visualitzacio.alternatives];
  const hasIntegratedTable = typeof taulaCount === 'number' && Boolean(onSelectTaula);
  const chartSpecs = hasIntegratedTable ? rawSpecs.filter((s) => s.tipus !== 'taula') : rawSpecs;
  const isTableSelected = hasIntegratedTable && (taulaActiva || chartSpecs.length === 0);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {chartSpecs.map((spec) => {
          const isActive = !isTableSelected && spec.id === activeSpec.id;
          return (
            <Tooltip key={spec.id} content={spec.motiu}>
              <button
                type="button"
                onClick={() => {
                  onSelectChart?.();
                  canviarSpecActiva(consultaId, spec.id);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  isActive ? PILL_ACTIVE : PILL_INACTIVE
                }`}
              >
                {buildSpecTabLabel(spec, chartSpecs)}
              </button>
            </Tooltip>
          );
        })}

        {hasIntegratedTable ? (
          <>
            {chartSpecs.length > 0 ? (
              <span
                aria-hidden="true"
                className="mx-0.5 h-4 w-px shrink-0 bg-[var(--border-subtle)]"
              />
            ) : null}
            <Tooltip content={TEXTOS_COMU.taula.titol}>
              <button
                type="button"
                onClick={() => onSelectTaula?.()}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  isTableSelected ? PILL_ACTIVE : PILL_INACTIVE
                }`}
              >
                <Table2 className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {TEXTOS_COMU.tipusGrafic.taula} ({taulaCount})
                </span>
              </button>
            </Tooltip>
          </>
        ) : null}

        {!isTableSelected && activeSpec.mostreig ? (
          <Badge variant="outline">
            {TEXTOS_COMU.switcher.mostreigEtiqueta(
              activeSpec.mostreig.files_enviades,
              activeSpec.mostreig.files_originals,
            )}
          </Badge>
        ) : null}
      </div>

      <div className="flex items-center gap-1">
        {!isTableSelected && canExportImage && onExportImage ? (
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onExportImage('png')}
              title={TEXTOS_COMU.switcher.descarregarPng}
            >
              <Download className="h-3.5 w-3.5" />
              {TEXTOS_COMU.switcher.descarregarPng}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onExportImage('svg')}
              title={TEXTOS_COMU.switcher.descarregarSvg}
            >
              {TEXTOS_COMU.switcher.descarregarSvg}
            </Button>
          </>
        ) : null}

        {showDockControls ? (
          <>
            <Tooltip content={TEXTOS_COMU.switcher.veureDreta}>
              <Button
                variant="outline"
                size="iconSm"
                onClick={() => obrirPanellDret(consultaId)}
                aria-label={TEXTOS_COMU.switcher.veureDreta}
              >
                <PanelRight className="h-3.5 w-3.5" />
              </Button>
            </Tooltip>
            <Tooltip content={TEXTOS_COMU.switcher.pantallaCompleta}>
              <Button
                variant="outline"
                size="iconSm"
                onClick={() => obrirPantallaCompleta(consultaId)}
                aria-label={TEXTOS_COMU.switcher.pantallaCompleta}
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </Button>
            </Tooltip>
          </>
        ) : null}
      </div>
    </div>
  );
}
