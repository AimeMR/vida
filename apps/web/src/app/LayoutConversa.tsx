import { motion } from 'motion/react';

import { ConversaThread } from '@/chat/ConversaThread';
import { TextComposer } from '@/composer/TextComposer';
import { EtiquetaOrbe } from '@/orb/EtiquetaOrbe';
import { ModeVeu } from '@/orb/ModeVeu';
import { OrbScene } from '@/orb/OrbScene';
import { useModeVeuObert } from '@/orb/useModeVeuObert';
import { ORB_LAYOUT_TRANSITION } from '@/state/orbMachine';

// L'orbe del xat (D04): a l'esquerra, enganxat a la conversa i sempre visible quan es fa scroll
// (sticky), amb una etiqueta que diu què fa. Mentre l'usuari parla, `ModeVeu` se l'emporta al
// centre.
const MIDA_ORBE_XAT = 110;

export function LayoutConversa() {
  const modeVeu = useModeVeuObert();

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[1480px] items-start px-4">
          <aside className="sticky top-[calc(50%-90px)] flex w-[150px] shrink-0 flex-col items-center gap-3 pt-2">
            {modeVeu ? (
              <div style={{ width: MIDA_ORBE_XAT, height: MIDA_ORBE_XAT }} />
            ) : (
              <motion.div
                layoutId="vida-orb-container"
                transition={ORB_LAYOUT_TRANSITION}
                className="shrink-0"
                style={{ width: MIDA_ORBE_XAT, height: MIDA_ORBE_XAT }}
              >
                <OrbScene size={MIDA_ORBE_XAT} interactive />
              </motion.div>
            )}
            <EtiquetaOrbe />
          </aside>
          <div className="min-w-0 flex-1">
            <ConversaThread />
          </div>
        </div>
      </div>
      <div className="shrink-0 border-t border-[var(--border-grid)] bg-[var(--bg-canvas)]/95 backdrop-blur-xs">
        {/* Alineat amb la conversa: el mateix buit de 150 px a l'esquerra que la columna de l'orbe */}
        <div className="mx-auto flex w-full max-w-[1480px] px-4">
          <div className="w-[150px] shrink-0" />
          <motion.div
            layoutId="vida-composer-container"
            transition={ORB_LAYOUT_TRANSITION}
            className="min-w-0 flex-1"
          >
            <TextComposer dropdownSide="top" ample />
          </motion.div>
        </div>
      </div>

      <ModeVeu />
    </div>
  );
}
