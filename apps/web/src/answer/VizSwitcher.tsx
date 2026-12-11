import { Download, Maximize2, PanelRight } from 'lucide-react';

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
}

export function VizSwitcher({
  consultaId,
  visualitzacio,
  activeSpec,
  showDockControls = true,
  canExportImage = false,
  onExportImage,
}: VizSwitcherProps) {
  const canviarSpecActiva = useVida((s) => s.canviarSpecActiva);
  const obrirPanellDret = useVida((s) => s.obrirPanellDret);
  const obrirPantallaCompleta = useVida((s) => s.obrirPantallaCompleta);

  const allSpecs = [visualitzacio.principal, ...visualitzacio.alternatives];

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {allSpecs.map((spec) => {
          const isActive = spec.id === activeSpec.id;
          return (
            <Tooltip key={spec.id} content={spec.motiu}>
              <button
                type="button"
                onClick={() => canviarSpecActiva(consultaId, spec.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--accent-primary)] text-[var(--text-primary)] shadow-xs'
                    : 'bg-[var(--bg-sidebar)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                {TEXTOS_COMU.tipusGrafic[spec.tipus]}
              </button>
            </Tooltip>
          );
        })}

        {activeSpec.mostreig ? (
          <Badge variant="outline">
            {TEXTOS_COMU.switcher.mostreigEtiqueta(
              activeSpec.mostreig.files_enviades,
              activeSpec.mostreig.files_originals,
            )}
          </Badge>
        ) : null}
      </div>

      <div className="flex items-center gap-1">
        {canExportImage && onExportImage ? (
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
