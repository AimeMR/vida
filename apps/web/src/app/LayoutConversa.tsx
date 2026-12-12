import { ChartColumn, MessageSquare } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo } from 'react';

import { esRespostaAmbGrafic } from '@/answer/graficsConversa';
import { ConversaGrafics } from '@/chat/ConversaGrafics';
import { ConversaThread } from '@/chat/ConversaThread';
import { Tabs } from '@/components/ui/tabs';
import { TextComposer } from '@/composer/TextComposer';
import { ORB_LAYOUT_TRANSITION } from '@/state/orbMachine';
import { useVida } from '@/state/store';
import { TEXTOS_COMU } from '@/theme/textos/comu';

export function LayoutConversa() {
  const vistaConversa = useVida((s) => s.vistaConversa);
  const setVistaConversa = useVida((s) => s.setVistaConversa);
  const missatges = useVida((s) => s.missatges);

  const nGrafics = useMemo(() => {
    let total = 0;
    for (const msg of missatges) {
      if (msg.rol === 'assistent' && esRespostaAmbGrafic(msg.resposta)) {
        total += 1;
      }
    }
    return total;
  }, [missatges]);

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex shrink-0 items-center justify-center border-b border-[var(--border-grid)] bg-[var(--bg-canvas)]/95 px-5 py-2 backdrop-blur-xs">
        <Tabs
          value={vistaConversa}
          onChange={setVistaConversa}
          options={[
            {
              value: 'xat',
              label: TEXTOS_COMU.graficsConversa.pestanyaXat,
              icon: <MessageSquare className="h-3.5 w-3.5" />,
            },
            {
              value: 'grafics',
              label: `${TEXTOS_COMU.graficsConversa.pestanyaGrafics} (${nGrafics})`,
              icon: <ChartColumn className="h-3.5 w-3.5" />,
            },
          ]}
        />
      </div>

      {vistaConversa === 'grafics' ? (
        <div className="flex-1 overflow-y-auto">
          <ConversaGrafics />
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto">
            <ConversaThread />
          </div>
          <div className="shrink-0 border-t border-[var(--border-grid)] bg-[var(--bg-canvas)]/95 backdrop-blur-xs">
            <motion.div
              layoutId="vida-composer-container"
              transition={ORB_LAYOUT_TRANSITION}
              className="w-full"
            >
              <TextComposer dropdownSide="top" />
            </motion.div>
          </div>
        </>
      )}
    </div>
  );
}
