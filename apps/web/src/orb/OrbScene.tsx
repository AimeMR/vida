import { useEffect, useId, useRef, useState } from 'react';

import { useVida } from '@/state/store';

import { adjuntarOrbe } from './motorOrbe';

// Orbe VIDA (Enric, P10). Aquest component només presta la seva caixa al motor únic
// (`motorOrbe.ts`): un sol context WebGL per a tota l'app, i l'animació continua quan l'orbe
// es mou de la pantalla d'inici al xat.

export interface OrbSceneProps {
  size?: number;
  interactive?: boolean;
  className?: string;
}

function OrbBarretinaSvg({
  size,
  withGlow = false,
  mostrarBarretina = true,
  className,
}: {
  size: number;
  withGlow?: boolean;
  mostrarBarretina?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const orbGradId = `vida-orb-grad-${uid}`;
  const redGradId = `vida-barretina-red-${uid}`;
  const bandGradId = `vida-barretina-band-${uid}`;

  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        flexShrink: 0,
        lineHeight: 0,
      }}
    >
      <svg
        viewBox="0 0 100 100"
        width={size}
        height={size}
        aria-hidden="true"
        style={{
          display: 'block',
          overflow: 'visible',
          filter: withGlow
            ? 'drop-shadow(0 4px 14px var(--orb-glow))'
            : 'drop-shadow(0 1px 4px var(--orb-glow))',
        }}
      >
        <defs>
          <radialGradient id={orbGradId} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="var(--orb-highlight, #fffde6)" />
            <stop offset="56%" stopColor="var(--orb-mid, #ffe97d)" />
            <stop offset="100%" stopColor="var(--orb-shadow, #ffc87a)" />
          </radialGradient>
          {mostrarBarretina ? (
            <>
              <linearGradient id={redGradId} x1="18%" y1="12%" x2="88%" y2="85%">
                <stop offset="0%" stopColor="#ea5449" />
                <stop offset="52%" stopColor="#cf2a2f" />
                <stop offset="100%" stopColor="#8e1820" />
              </linearGradient>
              <linearGradient id={bandGradId} x1="15%" y1="15%" x2="85%" y2="90%">
                <stop offset="0%" stopColor="#45414b" />
                <stop offset="55%" stopColor="#26242b" />
                <stop offset="100%" stopColor="#141317" />
              </linearGradient>
            </>
          ) : null}
        </defs>

        {mostrarBarretina ? (
          <>
            {/* Esfera groga càlida VIDA */}
            <circle cx="48" cy="61" r="33" fill={`url(#${orbGradId})`} />

            {/* Barretina catalana: cos vermell caigut cap a la dreta */}
            <path
              d="M 24 37 C 24 19, 39 9, 58 11 C 74 13, 86 24, 88 37 C 89 44, 83 47, 77 45 C 72 43, 71 36, 65 34 C 55 30, 38 32, 24 37 Z"
              fill={`url(#${redGradId})`}
            />

            {/* Plec subtil del cos vermell */}
            <path
              d="M 55 17 C 66 19, 75 26, 79 37"
              fill="none"
              stroke="#f58b7c"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.38"
            />

            {/* Franja negra tradicional ajustada a la corona de l'esfera */}
            <path
              d="M 21 41 C 32 34, 58 32, 72 39 C 73 35, 72 31, 69 29 C 56 24, 34 26, 23 33 C 20 35, 19.5 38.5, 21 41 Z"
              fill={`url(#${bandGradId})`}
            />
          </>
        ) : (
          <circle cx="50" cy="50" r="40" fill={`url(#${orbGradId})`} />
        )}
      </svg>
    </span>
  );
}

export function OrbScene({ size = 200, interactive = true, className }: OrbSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglFallback, setWebglFallback] = useState(false);
  const mostrarBarretina = useVida((s) => s.mostrarBarretina);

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
      <OrbBarretinaSvg
        size={size}
        withGlow
        mostrarBarretina={mostrarBarretina}
        className={className}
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
          top: mostrarBarretina ? '26%' : '16%',
          bottom: mostrarBarretina ? '10%' : '16%',
          left: mostrarBarretina ? '18%' : '16%',
          right: mostrarBarretina ? '18%' : '16%',
          borderRadius: '9999px',
          pointerEvents: 'none',
          transition: 'all 220ms ease',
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
  const mostrarBarretina = useVida((s) => s.mostrarBarretina);
  return <OrbBarretinaSvg size={size} mostrarBarretina={mostrarBarretina} className={className} />;
}
