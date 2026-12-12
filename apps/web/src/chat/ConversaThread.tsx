import { AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';

import { OrbScene } from '@/orb/OrbScene';
import { ORB_LAYOUT_TRANSITION } from '@/state/orbMachine';
import { useVida } from '@/state/store';
import { TEXTOS_COMU } from '@/theme/textos/comu';

import { MissatgeUsuari } from './MissatgeUsuari';
import { RespostaCard } from './RespostaCard';

export function ConversaThread() {
  const missatges = useVida((s) => s.missatges);
  const consultaEnCurs = useVida((s) => s.consultaEnCurs);
  const estatOrbe = useVida((s) => s.estatOrbe);
  const missatgeEstat = useVida((s) => s.missatgeEstat);
  const errorOrbe = useVida((s) => s.errorOrbe);
  const consultaRessaltadaId = useVida((s) => s.consultaRessaltadaId);
  const netejarConsultaRessaltada = useVida((s) => s.netejarConsultaRessaltada);

  const bottomRef = useRef<HTMLDivElement>(null);
  const hasPending = Boolean(consultaEnCurs);

  useEffect(() => {
    if (consultaRessaltadaId) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [consultaRessaltadaId, missatges.length, hasPending, missatgeEstat]);

  useEffect(() => {
    if (!consultaRessaltadaId) return;
    const el = document.getElementById(`resposta-${consultaRessaltadaId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const timer = setTimeout(() => {
      netejarConsultaRessaltada();
    }, 1800);
    return () => clearTimeout(timer);
  }, [consultaRessaltadaId, netejarConsultaRessaltada]);

  let lastAssistantId: string | null = null;
  for (let i = missatges.length - 1; i >= 0; i -= 1) {
    const item = missatges[i];
    if (item?.rol === 'assistent') {
      lastAssistantId = item.id;
      break;
    }
  }

  const showPendingTurn = Boolean(consultaEnCurs) || (estatOrbe === 'error' && !lastAssistantId);

  return (
    <div className="mx-auto flex w-full max-w-[840px] flex-col gap-6 px-4 pb-8 pt-2">
      {missatges.map((msg) => {
        if (msg.rol === 'usuari') {
          return <MissatgeUsuari key={msg.id} text={msg.text} />;
        }

        const isLastAssistant = !showPendingTurn && msg.id === lastAssistantId;
        return (
          <RespostaCard
            key={msg.id}
            resposta={msg.resposta}
            showActiveOrb={isLastAssistant}
            highlighted={consultaRessaltadaId === msg.resposta.consulta_id}
          />
        );
      })}

      {showPendingTurn ? (
        <div className="flex items-center gap-3">
          <div className="flex w-[56px] shrink-0 justify-center">
            <motion.div
              layoutId="vida-orb-container"
              transition={ORB_LAYOUT_TRANSITION}
              className="shrink-0"
              style={{ width: 48, height: 48 }}
            >
              <OrbScene size={48} interactive />
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            {estatOrbe === 'error' && errorOrbe ? (
              <div className="flex items-center gap-2.5 rounded-[20px] border border-[var(--error-soft)] bg-[var(--error-bg)] px-4 py-3 text-sm font-medium text-[var(--error-text)]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorOrbe}</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-sm font-medium text-[var(--text-secondary)]">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--orb-shadow)]" />
                <span>{missatgeEstat || TEXTOS_COMU.processantDefecte}</span>
              </div>
            )}
          </motion.div>
        </div>
      ) : null}

      {!showPendingTurn && estatOrbe === 'error' && errorOrbe ? (
        <div className="ml-[68px] flex items-center gap-2 rounded-2xl border border-[var(--error-soft)] bg-[var(--error-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--error-text)]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorOrbe}</span>
        </div>
      ) : null}

      <div ref={bottomRef} />
    </div>
  );
}
