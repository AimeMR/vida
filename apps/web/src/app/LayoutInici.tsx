import { AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';

import { TextComposer } from '@/composer/TextComposer';
import { OrbScene } from '@/orb/OrbScene';
import { useVida } from '@/state/store';
import { TEXTOS_COMU } from '@/theme/textos/comu';

export function LayoutInici() {
  const estatOrbe = useVida((s) => s.estatOrbe);
  const errorOrbe = useVida((s) => s.errorOrbe);

  return (
    <div className="flex flex-1 flex-col items-center justify-center overflow-hidden px-4 pb-20">
      <div className="flex w-full max-w-[840px] flex-col items-center gap-6">
        <motion.div
          layoutId="vida-orb-container"
          transition={{ type: 'spring', stiffness: 220, damping: 26 }}
        >
          <OrbScene size={200} interactive />
        </motion.div>

        <div className="max-w-md text-center">
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
            {TEXTOS_COMU.marca}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
            {TEXTOS_COMU.benvinguda}
          </p>
        </div>

        <motion.div
          layoutId="vida-composer-container"
          transition={{ type: 'spring', stiffness: 220, damping: 26 }}
          className="w-full"
        >
          <TextComposer dropdownSide="bottom" />
        </motion.div>

        {estatOrbe === 'error' && errorOrbe ? (
          <div className="flex items-center gap-2 rounded-full border border-[var(--error-soft)] bg-[var(--error-bg)] px-4 py-2 text-xs font-semibold text-[#7a231d]">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{errorOrbe}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
