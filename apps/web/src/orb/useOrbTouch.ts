import * as THREE from 'three';

import { useVida } from '@/state/store';

// Controlador de deformació tàctil gaussiana + retorn elàstic amortit (Jose — D46)
const SPRING_STIFFNESS = 340;
const SPRING_DAMPING = 16;

export interface OrbTouchController {
  hitDir: THREE.Vector3;
  getForce: () => number;
  step: (dtSeconds: number) => number;
  attach: (
    canvas: HTMLCanvasElement,
    camera: THREE.PerspectiveCamera,
    mesh: THREE.Mesh,
  ) => () => void;
}

export function createOrbTouchController(interactive: boolean): OrbTouchController {
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hitDir = new THREE.Vector3(0, 0, 1);

  let pressed = false;
  let force = 0;
  let velocity = 0;

  const updateHitPoint = (
    event: PointerEvent,
    canvas: HTMLCanvasElement,
    camera: THREE.PerspectiveCamera,
    mesh: THREE.Mesh,
  ): boolean => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;

    ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObject(mesh, false);
    const first = hits[0];
    if (!first) return false;

    const localPoint = mesh.worldToLocal(first.point.clone()).normalize();
    hitDir.copy(localPoint);
    return true;
  };

  return {
    hitDir,

    getForce: () => force,

    step: (dtSeconds: number) => {
      const dt = Math.min(dtSeconds, 0.033);
      const target = pressed ? 1.0 : 0.0;
      const acceleration = SPRING_STIFFNESS * (target - force) - SPRING_DAMPING * velocity;
      velocity += acceleration * dt;
      force += velocity * dt;

      if (!pressed && Math.abs(force) < 0.0004 && Math.abs(velocity) < 0.0004) {
        force = 0;
        velocity = 0;
      }

      return force;
    },

    attach: (canvas, camera, mesh) => {
      if (!interactive) {
        return () => {};
      }

      const onPointerDown = (ev: PointerEvent) => {
        if (!updateHitPoint(ev, canvas, camera, mesh)) return;
        pressed = true;
        canvas.setPointerCapture(ev.pointerId);
        useVida.getState().tocarOrbe();
      };

      const onPointerMove = (ev: PointerEvent) => {
        if (!pressed) return;
        updateHitPoint(ev, canvas, camera, mesh);
      };

      const release = (ev?: PointerEvent) => {
        if (!pressed) return;
        pressed = false;
        if (ev && canvas.hasPointerCapture(ev.pointerId)) {
          canvas.releasePointerCapture(ev.pointerId);
        }
        useVida.getState().alliberarOrbe();
      };

      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', release);
      canvas.addEventListener('pointercancel', release);
      canvas.addEventListener('pointerleave', release);

      return () => {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', release);
        canvas.removeEventListener('pointercancel', release);
        canvas.removeEventListener('pointerleave', release);
      };
    },
  };
}
