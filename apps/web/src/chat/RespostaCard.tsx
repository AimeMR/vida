import { FileText, Table2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { DataTable } from '@/answer/DataTable';
import { FontBadge } from '@/answer/FontBadge';
import { QueryExplainer } from '@/answer/QueryExplainer';
import { type VizExportHandle, VizRenderer } from '@/answer/VizRenderer';
import { VizSwitcher } from '@/answer/VizSwitcher';
import type { ChartSpec, Resposta } from '@/api/types';
import { Button } from '@/components/ui/button';
import { DownloadMenu } from '@/export/DownloadMenu';
import { PowerBiMenu } from '@/export/PowerBiMenu';
import { MiniOrb, OrbScene } from '@/orb/OrbScene';
import { ORB_LAYOUT_TRANSITION } from '@/state/orbMachine';
import { useVida } from '@/state/store';
import { TEXTOS_COMU } from '@/theme/textos/comu';
import { TEXTOS_INFORME } from '@/theme/textos/informe';

import { Aclariment } from './Aclariment';

const ALLOWED_MARKDOWN_ELEMENTS = ['p', 'strong', 'em', 'ul', 'ol', 'li', 'a', 'code'];

function resolveActiveSpec(resposta: Resposta, specActivaId?: string): ChartSpec | null {
  const viz = resposta.visualitzacio;
  if (!viz) return null;
  if (!specActivaId || specActivaId === viz.principal.id) {
    return viz.principal;
  }
  return viz.alternatives.find((a) => a.id === specActivaId) ?? viz.principal;
}

export interface RespostaCardProps {
  resposta: Resposta;
  showActiveOrb: boolean;
}

export function RespostaCard({ resposta, showActiveOrb }: RespostaCardProps) {
  const vizRef = useRef<VizExportHandle>(null);
  const [taulaOberta, setTaulaOberta] = useState(false);

  const specActivaId = useVida((s) => s.artefactes[resposta.consulta_id]?.specActivaId);
  const obrirInformeDialog = useVida((s) => s.obrirInformeDialog);

  const activeSpec = resolveActiveSpec(resposta, specActivaId);
  const esEstatEspecial = resposta.estat !== 'ok';

  return (
    <article className="flex items-start gap-3">
      {/* Columna esquerra fixa de 56px per a l'orbe actiu o mini-esfera estàtica */}
      <div className="flex w-[56px] shrink-0 justify-center pt-1">
        {showActiveOrb ? (
          <motion.div
            layoutId="vida-orb-container"
            transition={ORB_LAYOUT_TRANSITION}
            className="shrink-0"
            style={{ width: 48, height: 48 }}
          >
            <OrbScene size={48} interactive />
          </motion.div>
        ) : (
          <MiniOrb size={26} className="mt-1.5" />
        )}
      </div>

      {/* Columna dreta fluida amb la resposta completa */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="min-w-0 flex-1 rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-2xs"
      >
        <div className="flex flex-col gap-4">
          {/* Text resposta en Markdown limitat (D35: sense HTML ni taules) */}
          <div className="select-text space-y-2 text-sm leading-relaxed text-[var(--text-primary)] [&_a]:underline [&_a]:decoration-[var(--orb-shadow)] [&_code]:rounded-md [&_code]:bg-[var(--bg-sidebar)] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_li]:ml-5 [&_li]:list-disc [&_ol_li]:list-decimal [&_strong]:font-bold">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              allowedElements={ALLOWED_MARKDOWN_ELEMENTS}
              unwrapDisallowed
              components={{
                a: ({ href, children }) => (
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    {children}
                  </a>
                ),
              }}
            >
              {resposta.text_resposta}
            </ReactMarkdown>
          </div>

          {esEstatEspecial ? <Aclariment resposta={resposta} /> : null}

          {!esEstatEspecial && resposta.visualitzacio && activeSpec ? (
            <div className="flex flex-col gap-3 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">{activeSpec.titol}</h3>
                {activeSpec.subtitol ? (
                  <p className="text-xs text-[var(--text-secondary)]">{activeSpec.subtitol}</p>
                ) : null}
              </div>

              <VizSwitcher
                consultaId={resposta.consulta_id}
                visualitzacio={resposta.visualitzacio}
                activeSpec={activeSpec}
                canExportImage={
                  activeSpec.tipus !== 'kpi' &&
                  activeSpec.tipus !== 'mapa' &&
                  activeSpec.tipus !== 'taula'
                }
                onExportImage={(format) => vizRef.current?.exportImage(format)}
              />

              <VizRenderer
                ref={vizRef}
                consultaId={resposta.consulta_id}
                spec={activeSpec}
                height={320}
              />
            </div>
          ) : null}

          {!esEstatEspecial && resposta.taula && activeSpec?.tipus !== 'taula' ? (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setTaulaOberta((prev) => !prev)}
                className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[var(--bg-sidebar)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <Table2 className="h-3.5 w-3.5" />
                {TEXTOS_COMU.taula.titol} ({resposta.taula.files_totals})
              </button>
              {taulaOberta ? (
                <DataTable consultaId={resposta.consulta_id} taula={resposta.taula} compact />
              ) : null}
            </div>
          ) : null}

          {!esEstatEspecial && resposta.consulta ? (
            <QueryExplainer consulta={resposta.consulta} />
          ) : null}

          {!esEstatEspecial ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-grid)] pt-3">
              <FontBadge fonts={resposta.fonts} />

              <div className="flex flex-wrap items-center gap-1.5">
                <DownloadMenu consultaId={resposta.consulta_id} conversaId={resposta.conversa_id} />
                <PowerBiMenu consultaId={resposta.consulta_id} />
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    obrirInformeDialog(resposta.consulta_id, resposta.informe_id ?? null)
                  }
                >
                  <FileText className="h-3.5 w-3.5" />
                  {TEXTOS_INFORME.boto}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </motion.div>
    </article>
  );
}
