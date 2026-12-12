import { ChartColumn, MessageSquare } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useRef, useState } from 'react';

import { ChartTypeIcon } from '@/answer/ChartTypeIcon';
import { DataTable } from '@/answer/DataTable';
import { esRespostaAmbGrafic } from '@/answer/graficsConversa';
import { LevelTabs } from '@/answer/LevelTabs';
import { resolveVistaActiva } from '@/answer/nivells';
import { type VizExportHandle, VizRenderer } from '@/answer/VizRenderer';
import { VizSwitcher } from '@/answer/VizSwitcher';
import type { Resposta } from '@/api/types';
import { Button } from '@/components/ui/button';
import { useVida } from '@/state/store';
import { TEXTOS_COMU } from '@/theme/textos/comu';

function GraficGalleryCard({ resposta }: { resposta: Resposta }) {
  const vizRef = useRef<VizExportHandle>(null);
  const [vistaTaula, setVistaTaula] = useState(false);

  const specActivaId = useVida((s) => s.artefactes[resposta.consulta_id]?.specActivaId);
  const nivellActiu = useVida((s) => s.artefactes[resposta.consulta_id]?.nivellActiu ?? null);
  const obrirRespostaAlXat = useVida((s) => s.obrirRespostaAlXat);

  const { perNivell, activeVista, effectiveVisualitzacio, activeSpec, effectiveTaula } =
    resolveVistaActiva(resposta, nivellActiu, specActivaId);

  if (!effectiveVisualitzacio || !activeSpec) {
    return null;
  }

  const nomesTaula = activeSpec.tipus === 'taula';
  const mostraTaula = Boolean(effectiveTaula) && (vistaTaula || nomesTaula);

  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="flex min-w-0 flex-col gap-3 rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-2xs"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)]">
            <ChartTypeIcon tipus={activeSpec.tipus} className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-bold leading-snug text-[var(--text-primary)]">
              {activeSpec.titol}
            </h3>
            {activeSpec.subtitol ? (
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{activeSpec.subtitol}</p>
            ) : null}
          </div>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => obrirRespostaAlXat(resposta.consulta_id)}
          className="h-7 shrink-0 gap-1.5 rounded-full px-2.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          title={TEXTOS_COMU.graficsConversa.veureAlXat}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          <span>{TEXTOS_COMU.graficsConversa.veureAlXat}</span>
        </Button>
      </div>

      <LevelTabs
        consultaId={resposta.consulta_id}
        perNivell={perNivell}
        nivellActiu={activeVista?.nivell ?? nivellActiu}
      />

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

      {mostraTaula && effectiveTaula ? (
        <DataTable consultaId={resposta.consulta_id} taula={effectiveTaula} compact />
      ) : (
        <VizRenderer
          ref={vizRef}
          consultaId={resposta.consulta_id}
          spec={activeSpec}
          height={300}
        />
      )}
    </motion.article>
  );
}

export function ConversaGrafics() {
  const missatges = useVida((s) => s.missatges);
  const panellDretConsultaId = useVida((s) => s.panellDretConsultaId);
  const setVistaConversa = useVida((s) => s.setVistaConversa);

  const respostesAmbGrafic = useMemo(() => {
    const resultat: Resposta[] = [];
    for (const msg of missatges) {
      if (msg.rol === 'assistent' && esRespostaAmbGrafic(msg.resposta)) {
        resultat.push(msg.resposta);
      }
    }
    return resultat;
  }, [missatges]);

  if (respostesAmbGrafic.length === 0) {
    return (
      <div className="mx-auto flex h-full w-full max-w-md flex-col items-center justify-center gap-3 px-6 py-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)]">
          <ChartColumn className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-[var(--text-primary)]">
            {TEXTOS_COMU.graficsConversa.buitTitol}
          </h2>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {TEXTOS_COMU.graficsConversa.buitDescripcio}
          </p>
        </div>
        <Button variant="default" size="sm" onClick={() => setVistaConversa('xat')}>
          <MessageSquare className="h-3.5 w-3.5" />
          {TEXTOS_COMU.graficsConversa.tornaAlXat}
        </Button>
      </div>
    );
  }

  const singleColumn = respostesAmbGrafic.length === 1 || Boolean(panellDretConsultaId);

  return (
    <div
      className={`mx-auto flex w-full flex-col gap-4 px-5 pb-10 pt-4 ${
        singleColumn ? 'max-w-[880px]' : 'max-w-[1360px]'
      }`}
    >
      <p className="text-xs font-semibold text-[var(--text-secondary)]">
        {TEXTOS_COMU.graficsConversa.resumComptador(respostesAmbGrafic.length)}
      </p>

      <div className={`grid gap-5 ${singleColumn ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}`}>
        {respostesAmbGrafic.map((resposta) => (
          <GraficGalleryCard key={resposta.consulta_id} resposta={resposta} />
        ))}
      </div>
    </div>
  );
}
