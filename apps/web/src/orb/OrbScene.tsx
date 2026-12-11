import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

import type { EstatOrbe } from '@/state/orbMachine';
import { useVida } from '@/state/store';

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

      // Rotació molt subtil per donar sensació orgànica
      const estatActual = uniforms.uEstat.value;
      const rotSpeed = estatActual === 3 || estatActual === 4 ? 0.55 : 0.14;
      mesh.rotation.y += dtSeconds * rotSpeed;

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
