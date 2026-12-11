import { useEffect, useRef, useState } from 'react';

import { adjuntarOrbe } from './motorOrbe';

// Orbe VIDA (Enric, P10). Aquest component només presta la seva caixa al motor únic
// (`motorOrbe.ts`): un sol context WebGL per a tota l'app, i l'animació continua quan l'orbe
// es mou de la pantalla d'inici al xat.

export interface OrbSceneProps {
  size?: number;
  interactive?: boolean;
  className?: string;
}

export function OrbScene({ size = 200, interactive = true, className }: OrbSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglFallback, setWebglFallback] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const treure = adjuntarOrbe(container, { mida: size, interactiu: interactive });
    if (!treure) {
      setWebglFallback(true);
      return;
    }
    return treure;
  }, [interactive, size]);

  if (webglFallback) {
    return (
      <div
        className={className}
        style={{
          width: size,
          height: size,
          borderRadius: '9999px',
          background:
            'radial-gradient(circle at 35% 30%, var(--orb-highlight), var(--orb-mid) 55%, var(--orb-shadow))',
          boxShadow: '0 0 36px var(--orb-glow)',
        }}
      />
    );
  }

  return (
    <div
      className={className}
      style={{
        position: 'relative',
        width: size,
        height: size,
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: '14%',
          borderRadius: '9999px',
          pointerEvents: 'none',
          boxShadow: `0 ${Math.round(size * 0.05)}px ${Math.round(size * 0.16)}px ${Math.round(size * 0.04)}px var(--orb-glow)`,
        }}
      />
      <div
        ref={containerRef}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
        }}
      />
    </div>
  );
}

export function MiniOrb({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <span
      className={className}
      style={{
        display: 'inline-block',
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: '9999px',
        background:
          'radial-gradient(circle at 34% 28%, var(--orb-highlight), var(--orb-mid) 56%, var(--orb-shadow))',
        boxShadow: '0 2px 10px var(--orb-glow)',
      }}
    />
  );
}
