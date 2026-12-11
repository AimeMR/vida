import { motion } from 'motion/react';

import { ConversaThread } from '@/chat/ConversaThread';
import { TextComposer } from '@/composer/TextComposer';
import { ORB_LAYOUT_TRANSITION } from '@/state/orbMachine';

export function LayoutConversa() {
  return (
    <div className="flex flex-1 flex-col overflow-hidden">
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
    </div>
  );
}
