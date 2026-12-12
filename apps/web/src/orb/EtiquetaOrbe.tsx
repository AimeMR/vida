import { AnimatePresence, motion } from 'motion/react';

import type { EstatOrbe } from '@/state/orbMachine';
import { useVida } from '@/state/store';
import { TEXTOS_VEU } from '@/theme/textos/veu';

// Sota l'orbe del xat (Enric): diu què fa l'orbe ara i què passa si el toques.

function text(estat: EstatOrbe, missatgeEstat: string | null, errorOrbe: string | null): string {
  const t = TEXTOS_VEU.etiquetaOrbe;
  switch (estat) {
    case 'escoltant':
      return t.escoltant;
    case 'processant':
    case 'transicio_al_xat':
      return missatgeEstat || t.processant;
    case 'pensant':
      return missatgeEstat || t.pensant;
    case 'parlant':
      return t.parlant;
    case 'error':
      return errorOrbe || t.error;
    default:
      return t.repos;
  }
}

export function EtiquetaOrbe() {
  const estat = useVida((s) => s.estatOrbe);
  const missatgeEstat = useVida((s) => s.missatgeEstat);
  const errorOrbe = useVida((s) => s.errorOrbe);

  const missatge = text(estat, missatgeEstat, errorOrbe);
  const enRepos = estat === 'repos' || estat === 'pressionat_deformat';
  const actiu = estat === 'escoltant' || estat === 'parlant';

  return (
    <div className="flex min-h-[44px] flex-col items-center text-center" aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={missatge}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18 }}
          className={`flex items-center gap-2 text-sm font-semibold ${
            estat === 'error' ? 'text-[var(--error-text)]' : 'text-[var(--text-primary)]'
          }`}
        >
          {actiu ? (
            <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--orb-shadow)]" />
          ) : null}
          {missatge}
        </motion.span>
      </AnimatePresence>
      {enRepos ? (
        <span className="mt-1 text-xs text-[var(--text-secondary)]">{TEXTOS_VEU.dreceraEspai}</span>
      ) : null}
    </div>
  );
}
