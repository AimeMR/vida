import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

import type { EstatOrbe } from '@/state/orbMachine';
import { useVida } from '@/state/store';

import deformacioGlsl from './shaders/deformacio.glsl?raw';
import orbFragGlsl from './shaders/orb.frag.glsl?raw';
import orbVertGlsl from './shaders/orb.vert.glsl?raw';
import { createOrbTouchController } from './useOrbTouch';

// Orbe VIDA (Enric, P10-1). Llegeix `estatOrbe` i `nivellAudio` de useVida i allibera recursos en desmuntar.
// Cada estat (D47) és un pes 0–1 que s'acosta a l'estat actual a cada frame: els shaders
// barregen els 8 pesos i el canvi d'estat es veu com un fos de ~0,2 s, mai com un salt.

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

const N_ESTATS = 8;
const FOS_ESTAT_S = 0.2; // constant de temps del fos entre estats
const NIVELL_PUJADA_S = 0.04; // el nivell d'àudio puja ràpid…
const NIVELL_BAIXADA_S = 0.22; // …i baixa a poc a poc, perquè el batec no tremoli

const TOC_MAX_PX = 10;
const TOC_MAX_MS = 300;

const VERTEX_SHADER = orbVertGlsl.replace('// #include <deformacio>', deformacioGlsl);

// Només en desenvolupament: provar els estats des de la consola del navegador, p. ex.
//   vidaOrbe('pensant')   ·   vidaOrbe('parlant', 0.8)   ·   vidaOrbe('repos')
// Vite ho elimina del build de producció.
if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).vidaOrbe = (estat: EstatOrbe, nivell = 0) => {
    useVida.getState().setEstatOrbe(estat, null);
    useVida.getState().setNivellAudio(nivell);
  };
}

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
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
    camera.position.set(0, 0, 4.1);

    const DETAIL_LEVELS = [28, 20, 14] as const;
    let detailIdx = 0;
    let geometry: THREE.BufferGeometry = new THREE.IcosahedronGeometry(
      1.0,
      DETAIL_LEVELS[detailIdx],
    );

    const touchController = createOrbTouchController(interactive);
    const initialState = useVida.getState();

    let estatObjectiu = ESTAT_TO_INT[initialState.estatOrbe];
    let nivellObjectiu = initialState.nivellAudio;
    const pesos = Array.from({ length: N_ESTATS }, (_, i) => (i === estatObjectiu ? 1 : 0));

    const uniforms = {
      uTemps: { value: 0 },
      uTempsEstat: { value: 0 },
      uPesos: { value: pesos },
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
    scene.add(mesh);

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
      const estat = ESTAT_TO_INT[state.estatOrbe];
      if (estat !== estatObjectiu) {
        estatObjectiu = estat;
        uniforms.uTempsEstat.value = 0;
      }
      nivellObjectiu = state.nivellAudio;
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
      uniforms.uTempsEstat.value += dtSeconds;
      uniforms.uForca.value = touchController.step(dtSeconds);

      // Després d'una pausa de pestanya, el fos no ha de saltar de cop.
      const dt = Math.min(dtSeconds, 0.1);
      const kEstat = 1 - Math.exp(-dt / FOS_ESTAT_S);
      for (let i = 0; i < N_ESTATS; i++) {
        pesos[i]! += ((i === estatObjectiu ? 1 : 0) - pesos[i]!) * kEstat;
      }
      const nivell = uniforms.uNivellAudio.value;
      const tau = nivellObjectiu > nivell ? NIVELL_PUJADA_S : NIVELL_BAIXADA_S;
      uniforms.uNivellAudio.value = nivell + (nivellObjectiu - nivell) * (1 - Math.exp(-dt / tau));

      // Gira a poc a poc; més de pressa mentre processa i pensa.
      const rotSpeed = 0.12 + 0.6 * pesos[3]! + 0.25 * pesos[4]!;
      mesh.rotation.y += dt * rotSpeed;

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
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, [interactive]);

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
