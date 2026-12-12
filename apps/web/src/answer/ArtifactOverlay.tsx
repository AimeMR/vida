import { Maximize2, Minimize2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useRef } from 'react';

import type { Resposta } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useVida } from '@/state/store';
import { TEXTOS_COMU } from '@/theme/textos/comu';

import { DataTable } from './DataTable';
import { FontBadge } from './FontBadge';
import { LevelTabs } from './LevelTabs';
import { resolveVistaActiva } from './nivells';
import { type VizExportHandle, VizRenderer } from './VizRenderer';
import { VizSwitcher } from './VizSwitcher';

function findResposta(
  missatges: ReturnType<typeof useVida.getState>['missatges'],
  consultaId: string | null,
): Resposta | null {
  if (!consultaId) return null;
  for (const msg of missatges) {
    if (msg.rol === 'assistent' && msg.resposta.consulta_id === consultaId) {
      return msg.resposta;
    }
  }
  return null;
}

function ArtifactContent({
  resposta,
  chartHeight,
  isFullscreen,
  onClose,
  onToggleFullscreen,
}: {
  resposta: Resposta;
  chartHeight: number;
  isFullscreen: boolean;
  onClose: () => void;
  onToggleFullscreen: () => void;
}) {
  const vizRef = useRef<VizExportHandle>(null);
  const specActivaId = useVida((s) => s.artefactes[resposta.consulta_id]?.specActivaId);
  const nivellActiu = useVida((s) => s.artefactes[resposta.consulta_id]?.nivellActiu ?? null);
  const { perNivell, activeVista, effectiveVisualitzacio, activeSpec, effectiveTaula } =
    resolveVistaActiva(resposta, nivellActiu, specActivaId);

  return (
    <div className="flex h-full flex-col bg-[var(--bg-surface)]">
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
        <div className="min-w-0">
          <h3 className="truncate text-base font-bold text-[var(--text-primary)]">
            {activeSpec?.titol ?? resposta.pregunta}
          </h3>
          {activeSpec?.subtitol ? (
            <p className="text-xs text-[var(--text-secondary)]">{activeSpec.subtitol}</p>
          ) : null}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="iconSm"
            onClick={onToggleFullscreen}
            title={
              isFullscreen ? TEXTOS_COMU.switcher.veureDreta : TEXTOS_COMU.switcher.pantallaCompleta
            }
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </Button>
          <Button
            variant="ghost"
            size="iconSm"
            onClick={onClose}
            title={TEXTOS_COMU.switcher.tancaPanell}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5">
        {effectiveVisualitzacio && activeSpec ? (
          <>
            <LevelTabs
              consultaId={resposta.consulta_id}
              perNivell={perNivell}
              nivellActiu={activeVista?.nivell ?? nivellActiu}
            />
            <VizSwitcher
              consultaId={resposta.consulta_id}
              visualitzacio={effectiveVisualitzacio}
              activeSpec={activeSpec}
              showDockControls={false}
              canExportImage={
                activeSpec.tipus !== 'kpi' &&
                activeSpec.tipus !== 'mapa' &&
                activeSpec.tipus !== 'taula'
              }
              onExportImage={(format) => vizRef.current?.exportImage(format)}
            />
            <div className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <VizRenderer
                ref={vizRef}
                consultaId={resposta.consulta_id}
                spec={activeSpec}
                height={chartHeight}
              />
            </div>
          </>
        ) : null}

        {effectiveTaula ? (
          <div className="flex flex-col gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
              {TEXTOS_COMU.taula.titol}
            </h4>
            <DataTable consultaId={resposta.consulta_id} taula={effectiveTaula} />
          </div>
        ) : null}

        <FontBadge fonts={resposta.fonts} />
      </div>
    </div>
  );
}

export function ArtifactOverlay() {
  const missatges = useVida((s) => s.missatges);
  const panellDretId = useVida((s) => s.panellDretConsultaId);
  const pantallaCompletaId = useVida((s) => s.pantallaCompletaConsultaId);
  const tancarPanellDret = useVida((s) => s.tancarPanellDret);
  const obrirPantallaCompleta = useVida((s) => s.obrirPantallaCompleta);
  const tancarPantallaCompleta = useVida((s) => s.tancarPantallaCompleta);

  const rightResposta = findResposta(missatges, panellDretId);
  const fullResposta = findResposta(missatges, pantallaCompletaId);

  return (
    <>
      <AnimatePresence>
        {rightResposta && !fullResposta ? (
          <motion.aside
            key="artifact-right-panel"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: '46%', opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="h-full shrink-0 overflow-hidden border-l border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <ArtifactContent
              resposta={rightResposta}
              chartHeight={380}
              isFullscreen={false}
              onClose={tancarPanellDret}
              onToggleFullscreen={() => obrirPantallaCompleta(rightResposta.consulta_id)}
            />
          </motion.aside>
        ) : null}
      </AnimatePresence>

      <Dialog
        open={Boolean(fullResposta)}
        onOpenChange={(open) => {
          if (!open) tancarPantallaCompleta();
        }}
        fullscreen
        closeLabel={TEXTOS_COMU.tanca}
      >
        {fullResposta ? (
          <ArtifactContent
            resposta={fullResposta}
            chartHeight={460}
            isFullscreen
            onClose={tancarPantallaCompleta}
            onToggleFullscreen={tancarPantallaCompleta}
          />
        ) : null}
      </Dialog>
    </>
  );
}
