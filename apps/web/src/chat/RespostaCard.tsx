import { FileText, Table2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { DataTable } from '@/answer/DataTable';
import { FontBadge } from '@/answer/FontBadge';
import { AddLevelChips, LevelTabs } from '@/answer/LevelTabs';
import { resolveVistaActiva } from '@/answer/nivells';
import { QueryExplainer } from '@/answer/QueryExplainer';
import { type VizExportHandle, VizRenderer } from '@/answer/VizRenderer';
import { VizSwitcher } from '@/answer/VizSwitcher';
import type { Camp, Resposta } from '@/api/types';
import { Button } from '@/components/ui/button';
import { DownloadMenu } from '@/export/DownloadMenu';
import { MiniOrb, OrbScene } from '@/orb/OrbScene';
import { ORB_LAYOUT_TRANSITION } from '@/state/orbMachine';
import { useVida } from '@/state/store';
import { TEXTOS_COMU } from '@/theme/textos/comu';
import { TEXTOS_INFORME } from '@/theme/textos/informe';

import { Aclariment } from './Aclariment';

const ALLOWED_MARKDOWN_ELEMENTS = ['p', 'strong', 'em', 'ul', 'ol', 'li', 'a', 'code'];
const TIPUS_MESURA = new Set<Camp['tipus']>(['enter', 'decimal', 'percentatge']);

function esColumnaMesura(camp: Camp): boolean {
  if (!TIPUS_MESURA.has(camp.tipus)) return false;
  const nom = camp.camp.toLowerCase();
  return nom !== 'any' && nom !== 'periode' && !nom.startsWith('codi_');
}

/**
 * Detecta respostes `ok` d'una única xifra (1 fila i 1 sola mesura numèrica, sense gràfics
 * alternatius reals ni múltiples nivells) o purament informatives (sense visualització ni taula)
 * per mostrar-les en mode només text: sense caixa gràfica ni fila d'exportació.
 */
function esRespostaNomesText(resposta: Resposta): boolean {
  if (resposta.estat !== 'ok') return false;

  const viz = resposta.visualitzacio;
  const taula = resposta.taula;

  if (!viz && !taula) return true;

  if (viz?.per_nivell && viz.per_nivell.length >= 2) {
    return false;
  }

  if (viz) {
    const totsSpecs = [viz.principal, ...viz.alternatives];
    if (totsSpecs.some((spec) => spec.tipus !== 'kpi' && spec.tipus !== 'taula')) {
      return false;
    }
  }

  if (taula && (taula.files.length !== 1 || taula.files_totals !== 1)) {
    return false;
  }

  if (viz?.principal.tipus === 'kpi') {
    const spec = viz.principal;
    if (spec.dades.files.length !== 1) return false;
    const mesuresKpi =
      spec.codificacio.y && spec.codificacio.y.length > 0
        ? spec.codificacio.y.filter(esColumnaMesura)
        : spec.dades.columnes.filter(esColumnaMesura);
    return mesuresKpi.length === 1;
  }

  const dadesTaula = taula ?? viz?.principal.dades;
  if (!dadesTaula || dadesTaula.files.length !== 1) return false;
  return dadesTaula.columnes.filter(esColumnaMesura).length === 1;
}

export interface RespostaCardProps {
  resposta: Resposta;
  showActiveOrb: boolean;
}

export function RespostaCard({ resposta, showActiveOrb }: RespostaCardProps) {
  const vizRef = useRef<VizExportHandle>(null);
  const [vistaTaula, setVistaTaula] = useState(false);

  const specActivaId = useVida((s) => s.artefactes[resposta.consulta_id]?.specActivaId);
  const nivellActiu = useVida((s) => s.artefactes[resposta.consulta_id]?.nivellActiu ?? null);
  const obrirInformeDialog = useVida((s) => s.obrirInformeDialog);

  const { perNivell, activeVista, effectiveVisualitzacio, activeSpec, effectiveTaula } =
    resolveVistaActiva(resposta, nivellActiu, specActivaId);
  const esEstatEspecial = resposta.estat !== 'ok';
  const nomesText = esRespostaNomesText(resposta);
  const teGrafic = Boolean(effectiveVisualitzacio && activeSpec);
  const nomesTaula = !teGrafic || activeSpec?.tipus === 'taula';
  const mostraTaula = Boolean(effectiveTaula) && (vistaTaula || nomesTaula);
  const mostraContenidorDades =
    !esEstatEspecial && !nomesText && (teGrafic || Boolean(effectiveTaula));
  const teMetadadesPeu = resposta.fonts.length > 0 || Boolean(resposta.consulta);
  const mostraAccionsExport = !esEstatEspecial && !nomesText;
  const mostraPeu = !esEstatEspecial && (teMetadadesPeu || mostraAccionsExport);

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
          {/* 1. Encapçalament de text en Markdown limitat (D35: sense HTML ni taules) */}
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

          {/* 2. Contenidor principal del gràfic amb pestanyes de nivell i vista de taula integrada */}
          {mostraContenidorDades ? (
            <div className="flex flex-col gap-3 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {activeSpec?.titol ?? TEXTOS_COMU.taula.titol}
                </h3>
                {activeSpec?.subtitol ? (
                  <p className="text-xs text-[var(--text-secondary)]">{activeSpec.subtitol}</p>
                ) : null}
              </div>

              <LevelTabs
                consultaId={resposta.consulta_id}
                perNivell={perNivell}
                nivellActiu={activeVista?.nivell ?? nivellActiu}
              />

              {effectiveVisualitzacio && activeSpec ? (
                <VizSwitcher
                  consultaId={resposta.consulta_id}
                  visualitzacio={effectiveVisualitzacio}
                  activeSpec={activeSpec}
                  taulaCount={effectiveTaula ? effectiveTaula.files_totals : null}
                  taulaActiva={mostraTaula}
                  onSelectTaula={() => setVistaTaula(true)}
                  onSelectChart={() => setVistaTaula(false)}
                  canExportImage={
                    !mostraTaula &&
                    activeSpec.tipus !== 'kpi' &&
                    activeSpec.tipus !== 'mapa' &&
                    activeSpec.tipus !== 'taula'
                  }
                  onExportImage={(format) => vizRef.current?.exportImage(format)}
                />
              ) : effectiveTaula ? (
                <div className="flex items-center">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-3 py-1 text-xs font-semibold text-[var(--accent-primary-foreground)] shadow-xs">
                    <Table2 className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {TEXTOS_COMU.tipusGrafic.taula} ({effectiveTaula.files_totals})
                    </span>
                  </span>
                </div>
              ) : null}

              {mostraTaula && effectiveTaula ? (
                <DataTable consultaId={resposta.consulta_id} taula={effectiveTaula} compact />
              ) : activeSpec ? (
                <VizRenderer
                  ref={vizRef}
                  consultaId={resposta.consulta_id}
                  spec={activeSpec}
                  height={320}
                />
              ) : null}

              <AddLevelChips resposta={resposta} activeSpec={activeSpec} />
            </div>
          ) : !esEstatEspecial && nomesText ? (
            <AddLevelChips resposta={resposta} activeSpec={activeSpec} />
          ) : null}

          {/* 3. Peu de targeta compacte (1 fila en mode només text · 2 files amb gràfic/taula) */}
          {mostraPeu ? (
            <div className="flex flex-col gap-2.5 border-t border-[var(--border-grid)] pt-3">
              {/* Fila 1: metadades (fonts oficials) a l'esquerra + auditoria tècnica discreta a la dreta */}
              {teMetadadesPeu ? (
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <div className="min-w-0">
                    <FontBadge fonts={resposta.fonts} />
                  </div>
                  {resposta.consulta ? <QueryExplainer consulta={resposta.consulta} /> : null}
                </div>
              ) : null}

              {/* Fila 2: accions d'exportació alineades a l'esquerra (oculta en mode només text) */}
              {mostraAccionsExport ? (
                <div className="flex flex-wrap items-center gap-2">
                  <DownloadMenu
                    consultaId={resposta.consulta_id}
                    conversaId={resposta.conversa_id}
                  />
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
              ) : null}
            </div>
          ) : null}
        </div>
      </motion.div>
    </article>
  );
}
