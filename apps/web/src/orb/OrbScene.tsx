import { useEffect, useId, useRef, useState } from 'react';
import * as THREE from 'three';

import type { EstatOrbe } from '@/state/orbMachine';
import { useVida } from '@/state/store';

import { createBarretina3D } from './barretina';
import deformacioGlsl from './shaders/deformacio.glsl?raw';
import orbFragGlsl from './shaders/orb.frag.glsl?raw';
import orbVertGlsl from './shaders/orb.vert.glsl?raw';
import { createOrbTouchController } from './useOrbTouch';

// Esquelet P2 funcional (dueño: Enric — P10 Orbe).
// Llegeix `estatOrbe` i `nivellAudio` de useVida dins del bucle de render i allibera recursos en desmuntar.

const ESTAT_TO_INT: Record<EstatOrbe, number> = {
  repos: 0,
  pressionat_deformat: 1,
  escoltant: 2,
  processant: 3,
  pensant: 4,
  transicio_al_xat: 5,
  parlant: 6,
  error: 7,
};

const TOC_MAX_PX = 10;
const TOC_MAX_MS = 300;

const VERTEX_SHADER = orbVertGlsl.replace('// #include <deformacio>', deformacioGlsl);

const BARRETINA_BASE_ROT_X = 0.06;
const BARRETINA_BASE_ROT_Y = -0.14;
const BARRETINA_BASE_ROT_Z = -0.09;

export interface OrbSceneProps {
  size?: number;
  interactive?: boolean;
  className?: string;
}

function OrbBarretinaSvg({
  size,
  withGlow = false,
  className,
}: {
  size: number;
  withGlow?: boolean;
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
        </defs>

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
      </svg>
    </span>
  );
}

export function OrbScene({ size = 200, interactive = true, className }: OrbSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglFallback, setWebglFallback] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio || 1, 2), 3));
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    canvas.style.cursor = interactive ? 'pointer' : 'default';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    // Enquadrament ajustat perquè la barretina catalana es vegi sencera i sense retalls a 200px i a 48px
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
    camera.position.set(0, 0.02, 4.95);

    const orbGroup = new THREE.Group();
    orbGroup.position.set(-0.04, -0.24, 0);
    scene.add(orbGroup);

    const DETAIL_LEVELS = [28, 20, 14] as const;
    let detailIdx = 0;
    let geometry: THREE.BufferGeometry = new THREE.IcosahedronGeometry(
      1.0,
      DETAIL_LEVELS[detailIdx],
    );

    const touchController = createOrbTouchController(interactive);
    const initialState = useVida.getState();

    const uniforms = {
      uTemps: { value: 0 },
      uEstat: { value: ESTAT_TO_INT[initialState.estatOrbe] },
      uNivellAudio: { value: initialState.nivellAudio },
      uPuntTocat: { value: touchController.hitDir },
      uForca: { value: 0 },
      uRadi: { value: 1.0 },
    };

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: orbFragGlsl,
      uniforms,
      transparent: true,
    });

    const mesh = new THREE.Mesh(geometry, material);
    orbGroup.add(mesh);

    // Barretina catalana 3D com a germana de l'esfera (no interfereix amb el raycasting tàctil)
    const barretina = createBarretina3D();
    orbGroup.add(barretina.group);

    const detachTouch = touchController.attach(canvas, camera, mesh);

    // Toc curt = gravar / aturar la veu (P9-3). S'afegeix després del controlador tàctil
    // de Jose perquè el seu `alliberarOrbe` corri abans i no trepitgi l'estat `escoltant`.
    // Arrossegar continua sent seu (deformació).
    let tocInici: { x: number; y: number; t: number } | null = null;
    const onTocInici = (ev: PointerEvent) => {
      tocInici = { x: ev.clientX, y: ev.clientY, t: performance.now() };
    };
    const onTocFi = (ev: PointerEvent) => {
      const inici = tocInici;
      tocInici = null;
      if (!interactive || !inici) return;
      const dist = Math.hypot(ev.clientX - inici.x, ev.clientY - inici.y);
      if (dist < TOC_MAX_PX && performance.now() - inici.t < TOC_MAX_MS) {
        useVida.getState().alternarGravacio();
      }
    };
    canvas.addEventListener('pointerdown', onTocInici);
    canvas.addEventListener('pointerup', onTocFi);

    const updateSize = () => {
      const width = Math.max(container.clientWidth, 1);
      const height = Math.max(container.clientHeight, 1);
      renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio || 1, 2), 3));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };

    updateSize();
    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(container);

    const unsubscribe = useVida.subscribe((state) => {
      uniforms.uEstat.value = ESTAT_TO_INT[state.estatOrbe];
      uniforms.uNivellAudio.value = state.nivellAudio;
    });

    let rafId = 0;
    let lastTime = performance.now();
    let slowFrames = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const frameMs = now - lastTime;
      lastTime = now;

      // Protecció de rendiment: si un frame triga > 33 ms de manera sostinguda (ignorant pauses de pestanya), baixa el detall mantenint silueta circular
      if (frameMs > 33 && frameMs < 250 && detailIdx < DETAIL_LEVELS.length - 1) {
        slowFrames += 1;
        if (slowFrames >= 10) {
          detailIdx += 1;
          slowFrames = 0;
          const nextGeometry = new THREE.IcosahedronGeometry(1.0, DETAIL_LEVELS[detailIdx]!);
          mesh.geometry = nextGeometry;
          geometry.dispose();
          geometry = nextGeometry;
        }
      } else {
        slowFrames = Math.max(0, slowFrames - 1);
      }

      const dtSeconds = frameMs / 1000;
      uniforms.uTemps.value += dtSeconds;
      uniforms.uForca.value = touchController.step(dtSeconds);

      const t = uniforms.uTemps.value;
      const estatActual = uniforms.uEstat.value;
      const audioActual = uniforms.uNivellAudio.value;

      // Rotació molt subtil de l'esfera per donar sensació orgànica
      const rotSpeed = estatActual === 3 || estatActual === 4 ? 0.55 : 0.14;
      mesh.rotation.y += dtSeconds * rotSpeed;

      // La barretina acompanya la respiració, s'expandeix amb l'ondulació d'àudio i balanceja suaument
      const breath = 1.012 + 0.012 * Math.sin(t * 1.6);
      const audioWaveClearance =
        estatActual === 2 || estatActual === 6 ? 1 + 0.014 + audioActual * 0.044 : 1;
      const voiceLift = estatActual === 2 || estatActual === 6 ? audioActual * 0.032 : 0;
      barretina.group.scale.setScalar(breath * audioWaveClearance);
      barretina.group.position.y = voiceLift * 0.55;
      barretina.group.rotation.x = BARRETINA_BASE_ROT_X + Math.sin(t * 1.1) * 0.022;
      barretina.group.rotation.y = BARRETINA_BASE_ROT_Y + Math.sin(t * 0.75) * 0.055;
      barretina.group.rotation.z =
        BARRETINA_BASE_ROT_Z + Math.cos(t * 1.35) * 0.02 - voiceLift * 0.55;

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      unsubscribe();
      detachTouch();
      canvas.removeEventListener('pointerdown', onTocInici);
      canvas.removeEventListener('pointerup', onTocFi);
      resizeObserver.disconnect();
      barretina.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, [interactive]);

  if (webglFallback) {
    return <OrbBarretinaSvg size={size} withGlow className={className} />;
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
          top: '26%',
          bottom: '10%',
          left: '18%',
          right: '18%',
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
  return <OrbBarretinaSvg size={size} className={className} />;
}
