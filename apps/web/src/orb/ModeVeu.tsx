import {
  AnimatePresence,
  type MotionValue,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react';
import { useEffect } from 'react';

import { ORB_LAYOUT_TRANSITION } from '@/state/orbMachine';
import { useVida } from '@/state/store';
import { TEXTOS_VEU } from '@/theme/textos/veu';

import { OrbScene } from './OrbScene';
import { useModeVeuObert } from './useModeVeuObert';

// Mode de parlar (Enric): al xat, mentre l'usuari parla, l'orbe vola de la columna al centre i
// creix sobre la conversa desenfocada, amb un focus de llum i un halo que segueixen la veu. Quan acaba de parlar, torna a la columna.
// Fa servir el mateix `layoutId` que l'orbe de la columna: qui el pinta (`LayoutConversa`) no
// el munta mentre aquest mode és obert, i Motion anima el viatge d'anada i tornada.
// El nivell de la veu es llegeix amb `subscribe` (no amb un selector) perquè canvia a cada
// frame: anima valors de Motion sense tornar a pintar React.

const MIDA_ORBE_MODE_VEU = 260;
const BARRES = [0.45, 0.75, 1, 0.75, 0.45];

function Barra({ nivell, factor }: { nivell: MotionValue<number>; factor: number }) {
  const alcada = useTransform(nivell, (v) => 6 + v * 34 * factor);
  return (
    <motion.span className="w-1.5 rounded-full bg-[var(--orb-shadow)]" style={{ height: alcada }} />
  );
}

function Escena() {
  const nivellCru = useMotionValue(useVida.getState().nivellAudio);
  const nivell = useSpring(nivellCru, { stiffness: 260, damping: 26 });
  useEffect(() => useVida.subscribe((s) => nivellCru.set(s.nivellAudio)), [nivellCru]);

  const escalaHalo = useTransform(nivell, [0, 1], [1, 1.45]);
  const opacitatHalo = useTransform(nivell, [0, 1], [0.55, 1]);

  return (
    <>
      {/* Focus de llum càlida darrere de l'orbe */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: 'radial-gradient(circle at 50% 42%, var(--orb-glow) 0%, transparent 45%)',
        }}
      />

      <div
        className="relative flex items-center justify-center"
        style={{ width: MIDA_ORBE_MODE_VEU, height: MIDA_ORBE_MODE_VEU }}
      >
        {/* Halo que respira amb la veu */}
        <motion.div
          className="pointer-events-none absolute rounded-full blur-2xl"
          style={{
            width: MIDA_ORBE_MODE_VEU * 1.7,
            height: MIDA_ORBE_MODE_VEU * 1.7,
            background: 'radial-gradient(circle, var(--orb-glow) 0%, transparent 65%)',
            scale: escalaHalo,
            opacity: opacitatHalo,
          }}
        />

        <motion.div
          layoutId="vida-orb-container"
          transition={ORB_LAYOUT_TRANSITION}
          className="relative z-10 shrink-0"
          style={{ width: MIDA_ORBE_MODE_VEU, height: MIDA_ORBE_MODE_VEU }}
        >
          <OrbScene size={MIDA_ORBE_MODE_VEU} interactive />
        </motion.div>
      </div>

      <motion.div
        className="relative flex max-w-sm flex-col items-center gap-2 text-center"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.18, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="flex h-10 items-center gap-1.5" aria-hidden="true">
          {BARRES.map((factor, i) => (
            <Barra key={i} nivell={nivell} factor={factor} />
          ))}
        </div>
        <span className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
          {TEXTOS_VEU.etiquetaOrbe.escoltant}
        </span>
        <span className="text-sm text-[var(--text-secondary)]">{TEXTOS_VEU.modeVeuAjuda}</span>
        <span className="mt-1 text-xs text-[var(--text-secondary)]">
          {TEXTOS_VEU.modeVeuAcabar}
        </span>
      </motion.div>
    </>
  );
}

export function ModeVeu() {
  const obert = useModeVeuObert();

  return (
    <AnimatePresence>
      {obert ? (
        <motion.div
          key="mode-veu"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-[var(--bg-canvas)]/80 backdrop-blur-lg"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28 }}
          role="dialog"
          aria-modal="true"
          aria-label={TEXTOS_VEU.etiquetaOrbe.escoltant}
        >
          <Escena />
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
