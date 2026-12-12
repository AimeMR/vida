// Motor únic de l'orbe (Enric, P10-4 · rendiment).
//
// Hi ha un sol WebGLRenderer, un sol shader i una sola animació per a tota l'app. Els
// OrbScene només presten la seva caixa: quan l'orbe passa de la pantalla d'inici al xat, o
// del torn pendent a la card, el canvas es mou d'una caixa a l'altra i
// - no es crea cap context WebGL nou ni es recompilen els shaders (estalvia una estrebada
//   just quan arriba la resposta, i el navegador no es queda sense contextos);
// - l'animació continua on era (els pesos d'estat i el temps no tornen a zero).
//
// Si hi ha més d'un OrbScene muntat alhora, el canvas és del darrer; quan es desmunta, torna
// a l'anterior.

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import type { EstatOrbe } from '@/state/orbMachine';
import { useVida } from '@/state/store';

import deformacioGlsl from './shaders/deformacio.glsl?raw';
import orbFragGlsl from './shaders/orb.frag.glsl?raw';
import orbVertGlsl from './shaders/orb.vert.glsl?raw';
import { createBarretina3D } from './barretina';
import { createOrbTouchController, type OrbTouchController } from './useOrbTouch';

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

// Detall de la malla segons la mida: un orbe de 48 px no necessita 50.000 vèrtexs.
const MIDA_PETITA_PX = 96;
const DETALL_GRAN = [28, 20, 14] as const;
const DETALL_PETIT = [10, 7, 5] as const;
const FRAME_LENT_MS = 33;

// Barretina de Jose (P11-2): inclinació de repòs i enquadrament perquè es vegi sencera.
const BARRETINA_ROT_X = 0.06;
const BARRETINA_ROT_Y = -0.14;
const BARRETINA_ROT_Z = -0.09;
const FOS_BARRETINA_S = 0.16;
const CAM_Z_SENSE_BARRETINA = 4.2;
const CAM_Z_AMB_BARRETINA = 4.95;

const TOC_MAX_PX = 10;
const TOC_MAX_MS = 300;

const VERTEX_SHADER = orbVertGlsl.replace('// #include <deformacio>', deformacioGlsl);

interface Motor {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  grupOrbe: THREE.Group;
  mesh: THREE.Mesh;
  barretina: THREE.Group;
  uniforms: {
    uTemps: { value: number };
    uTempsEstat: { value: number };
    uPesos: { value: number[] };
    uNivellAudio: { value: number };
    uPuntTocat: { value: THREE.Vector3 };
    uForca: { value: number };
    uRadi: { value: number };
  };
}

interface Adjunt {
  container: HTMLElement;
  mida: number;
  interactiu: boolean;
}

interface Actiu {
  adjunt: Adjunt;
  touch: OrbTouchController;
  nivellsDetall: readonly number[];
  idxDetall: number;
  framesLents: number;
  desconnectar: () => void;
}

let motor: Motor | null | undefined; // undefined: encara no creat · null: sense WebGL
const geometries = new Map<number, THREE.BufferGeometry>();
const adjunts: Adjunt[] = [];
let actiu: Actiu | null = null;

let estatObjectiu = ESTAT_TO_INT[useVida.getState().estatOrbe];
let nivellObjectiu = 0;
let barretinaObjectiu = useVida.getState().mostrarBarretina ? 1 : 0;
let pesBarretina = barretinaObjectiu;
const pesos = Array.from({ length: N_ESTATS }, (_, i) => (i === estatObjectiu ? 1 : 0));

let rafId = 0;
let darrerFrame = 0;

// Mesures per a `vidaRendiment()`: els darrers ~10 s d'intervals entre frames.
const MESURES = 600;
const intervals = new Float32Array(MESURES);
const tempsRender = new Float32Array(MESURES);
let nMesures = 0;

/**
 * Posa l'orbe dins de `container`. Retorna la funció per treure'l, o `null` si el navegador
 * no té WebGL (l'OrbScene pinta llavors un degradat estàtic).
 */
export function adjuntarOrbe(
  container: HTMLElement,
  opcions: { mida: number; interactiu: boolean },
): (() => void) | null {
  const m = obtenirMotor();
  if (!m) return null;

  const adjunt: Adjunt = { container, mida: opcions.mida, interactiu: opcions.interactiu };
  adjunts.push(adjunt);
  activar(m, adjunt);

  return () => {
    const i = adjunts.indexOf(adjunt);
    if (i >= 0) adjunts.splice(i, 1);
    if (actiu?.adjunt !== adjunt) return;
    desactivar();
    const anterior = adjunts[adjunts.length - 1];
    if (anterior) activar(m, anterior);
  };
}

function obtenirMotor(): Motor | null {
  if (motor !== undefined) return motor;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    motor = null;
    return motor;
  }
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.style.touchAction = 'none';

  const inicial = useVida.getState();
  barretinaObjectiu = inicial.mostrarBarretina ? 1 : 0;
  pesBarretina = barretinaObjectiu;

  const scene = new THREE.Scene();
  // Enquadrament adaptatiu: amb barretina es veu sencera sense retalls; sense barretina, centrat.
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
  camera.position.set(
    0,
    0.02 * pesBarretina,
    CAM_Z_SENSE_BARRETINA + (CAM_Z_AMB_BARRETINA - CAM_Z_SENSE_BARRETINA) * pesBarretina,
  );
  const grupOrbe = new THREE.Group();
  grupOrbe.position.set(-0.04 * pesBarretina, -0.24 * pesBarretina, 0);
  scene.add(grupOrbe);

  const uniforms: Motor['uniforms'] = {
    uTemps: { value: 0 },
    uTempsEstat: { value: 0 },
    uPesos: { value: pesos },
    uNivellAudio: { value: 0 },
    uPuntTocat: { value: new THREE.Vector3(0, 0, 1) },
    uForca: { value: 0 },
    uRadi: { value: 1.0 },
  };
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: orbFragGlsl,
    uniforms,
    transparent: true,
  });
  const mesh = new THREE.Mesh(geometria(DETALL_GRAN[0]), material);
  grupOrbe.add(mesh);
  // Germana de l'esfera, no filla: no gira amb ella ni entra al raycasting tàctil.
  const barretina = createBarretina3D().group;
  barretina.visible = pesBarretina > 0.01;
  grupOrbe.add(barretina);

  // L'estat pot haver canviat entre la càrrega del mòdul i el primer orbe.
  estatObjectiu = ESTAT_TO_INT[inicial.estatOrbe];
  nivellObjectiu = inicial.nivellAudio;
  useVida.subscribe((state) => {
    const estat = ESTAT_TO_INT[state.estatOrbe];
    if (estat !== estatObjectiu) {
      estatObjectiu = estat;
      uniforms.uTempsEstat.value = 0;
    }
    nivellObjectiu = state.nivellAudio;
    barretinaObjectiu = state.mostrarBarretina ? 1 : 0;
  });

  motor = { renderer, scene, camera, grupOrbe, mesh, barretina, uniforms };
  return motor;
}

/** Icosaedre amb els vèrtexs compartits: el vertex shader corre ~6 vegades menys. */
function geometria(detall: number): THREE.BufferGeometry {
  const desada = geometries.get(detall);
  if (desada) return desada;
  const base = new THREE.IcosahedronGeometry(1.0, detall);
  base.deleteAttribute('normal'); // el shader treu la normal de la posició
  base.deleteAttribute('uv');
  const indexada = mergeVertices(base);
  base.dispose();
  indexada.computeBoundingSphere();
  geometries.set(detall, indexada);
  return indexada;
}

function activar(m: Motor, adjunt: Adjunt): void {
  if (actiu) desactivar();

  const canvas = m.renderer.domElement;
  canvas.style.cursor = adjunt.interactiu ? 'pointer' : 'default';
  adjunt.container.appendChild(canvas);

  const nivellsDetall = adjunt.mida < MIDA_PETITA_PX ? DETALL_PETIT : DETALL_GRAN;
  m.mesh.geometry = geometria(nivellsDetall[0]);

  const touch = createOrbTouchController(adjunt.interactiu);
  m.uniforms.uPuntTocat.value = touch.hitDir;
  const desferTouch = touch.attach(canvas, m.camera, m.mesh);

  // Toc curt = gravar / aturar la veu (P9-3). S'afegeix després del controlador tàctil
  // de Jose perquè el seu `alliberarOrbe` corri abans i no trepitgi l'estat `escoltant`.
  let tocInici: { x: number; y: number; t: number } | null = null;
  const onTocInici = (ev: PointerEvent) => {
    tocInici = { x: ev.clientX, y: ev.clientY, t: performance.now() };
  };
  const onTocFi = (ev: PointerEvent) => {
    const inici = tocInici;
    tocInici = null;
    if (!adjunt.interactiu || !inici) return;
    const dist = Math.hypot(ev.clientX - inici.x, ev.clientY - inici.y);
    if (dist < TOC_MAX_PX && performance.now() - inici.t < TOC_MAX_MS) {
      useVida.getState().alternarGravacio();
    }
  };
  canvas.addEventListener('pointerdown', onTocInici);
  canvas.addEventListener('pointerup', onTocFi);

  const ajustarMida = () => {
    const amplada = Math.max(adjunt.container.clientWidth, 1);
    const alcada = Math.max(adjunt.container.clientHeight, 1);
    // La vora ja té antialiasing analític: més de 2 píxels per punt no es nota i costa molt.
    m.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    m.renderer.setSize(amplada, alcada, false);
    m.camera.aspect = amplada / alcada;
    m.camera.updateProjectionMatrix();
  };
  ajustarMida();
  const observador = new ResizeObserver(ajustarMida);
  observador.observe(adjunt.container);

  actiu = {
    adjunt,
    touch,
    nivellsDetall,
    idxDetall: 0,
    framesLents: 0,
    desconnectar: () => {
      observador.disconnect();
      desferTouch();
      canvas.removeEventListener('pointerdown', onTocInici);
      canvas.removeEventListener('pointerup', onTocFi);
      if (canvas.parentElement === adjunt.container) adjunt.container.removeChild(canvas);
    },
  };

  if (!rafId) {
    darrerFrame = performance.now();
    rafId = requestAnimationFrame(animar);
  }
}

function desactivar(): void {
  actiu?.desconnectar();
  actiu = null;
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
}

function animar(ara: number): void {
  rafId = requestAnimationFrame(animar);
  const m = motor;
  const a = actiu;
  if (!m || !a) return;

  const frameMs = ara - darrerFrame;
  darrerFrame = ara;

  // Si un frame triga > 33 ms de manera sostinguda (ignorant pauses de pestanya), baixa el
  // detall de la malla mantenint la silueta circular.
  if (frameMs > FRAME_LENT_MS && frameMs < 250 && a.idxDetall < a.nivellsDetall.length - 1) {
    a.framesLents += 1;
    if (a.framesLents >= 10) {
      a.idxDetall += 1;
      a.framesLents = 0;
      m.mesh.geometry = geometria(a.nivellsDetall[a.idxDetall]!);
    }
  } else {
    a.framesLents = Math.max(0, a.framesLents - 1);
  }

  const u = m.uniforms;
  const dtSeconds = frameMs / 1000;
  u.uTemps.value += dtSeconds;
  u.uTempsEstat.value += dtSeconds;
  u.uForca.value = a.touch.step(dtSeconds);

  // Després d'una pausa de pestanya, el fos no ha de saltar de cop.
  const dt = Math.min(dtSeconds, 0.1);
  const kEstat = 1 - Math.exp(-dt / FOS_ESTAT_S);
  for (let i = 0; i < N_ESTATS; i++) {
    pesos[i]! += ((i === estatObjectiu ? 1 : 0) - pesos[i]!) * kEstat;
  }
  const nivell = u.uNivellAudio.value;
  const tau = nivellObjectiu > nivell ? NIVELL_PUJADA_S : NIVELL_BAIXADA_S;
  u.uNivellAudio.value = nivell + (nivellObjectiu - nivell) * (1 - Math.exp(-dt / tau));

  // Transició suau en mostrar/amagar la barretina i recentratge automàtic de l'esfera.
  const kBarretina = 1 - Math.exp(-dt / FOS_BARRETINA_S);
  pesBarretina += (barretinaObjectiu - pesBarretina) * kBarretina;
  if (Math.abs(barretinaObjectiu - pesBarretina) < 0.002) {
    pesBarretina = barretinaObjectiu;
  }
  m.grupOrbe.position.set(-0.04 * pesBarretina, -0.24 * pesBarretina, 0);
  m.camera.position.y = 0.02 * pesBarretina;
  m.camera.position.z =
    CAM_Z_SENSE_BARRETINA + (CAM_Z_AMB_BARRETINA - CAM_Z_SENSE_BARRETINA) * pesBarretina;

  // Gira a poc a poc; més de pressa mentre processa i pensa.
  m.mesh.rotation.y += dt * (0.12 + 0.6 * pesos[3]! + 0.25 * pesos[4]!);
  const barretinaVisible = pesBarretina > 0.01;
  m.barretina.visible = barretinaVisible;
  if (barretinaVisible) {
    moureBarretina(m.barretina, u.uTemps.value, u.uNivellAudio.value, pesBarretina);
  }

  const t0 = performance.now();
  m.renderer.render(m.scene, m.camera);
  if (frameMs < 250) {
    intervals[nMesures % MESURES] = frameMs;
    tempsRender[nMesures % MESURES] = performance.now() - t0;
    nMesures += 1;
  }
}

/**
 * La barretina segueix la superfície: mateixa fórmula de radi que `radi()` a orb.vert.glsl
 * (sense el soroll) i un marge per al soroll, perquè l'esfera no la travessi mai.
 */
function moureBarretina(
  barretina: THREE.Group,
  t: number,
  nivell: number,
  factorEscala: number,
): void {
  const [repos, pres, esc, proc, pens, trans, parl] = pesos as [
    number, number, number, number, number, number, number,
  ];
  const nv = nivell * nivell;
  const radi =
    1 +
    (repos + trans) * 0.016 * Math.sin(t * 1.3) +
    pens * 0.032 * Math.sin(t * 2.1) -
    pres * 0.025 +
    (parl * 0.06 + esc * 0.025) * nv;
  const marge =
    0.018 + 0.03 * pens + 0.02 * proc + esc * (0.01 + 0.09 * nv) + parl * (0.008 + 0.07 * nv);
  barretina.scale.setScalar((radi + marge * 0.8) * factorEscala);

  // Balanceig suau de Jose; amb la veu s'aixeca una mica.
  const aixecament = (esc + parl) * nivell * 0.032;
  barretina.position.y = aixecament * 0.55;
  barretina.rotation.x = BARRETINA_ROT_X + Math.sin(t * 1.1) * 0.022;
  barretina.rotation.y = BARRETINA_ROT_Y + Math.sin(t * 0.75) * 0.055;
  barretina.rotation.z = BARRETINA_ROT_Z + Math.cos(t * 1.35) * 0.02 - aixecament * 0.55;
}

// Només en desenvolupament (Vite ho elimina del build de producció). A la consola:
//   vidaOrbe('pensant')  ·  vidaOrbe('parlant', 0.8)  ·  vidaOrbe('repos')
//   vidaRendiment()      → frames dels darrers ~10 s (p50, p95, màxim, > 33 ms)
//   vidaRendiment(true)  → el mateix i torna a començar a comptar
if (import.meta.env.DEV) {
  const w = window as unknown as Record<string, unknown>;
  w.vidaOrbe = (estat: EstatOrbe, nivell = 0) => {
    useVida.getState().setEstatOrbe(estat, null);
    useVida.getState().setNivellAudio(nivell);
  };
  w.vidaRendiment = (reiniciar = false) => {
    const n = Math.min(nMesures, MESURES);
    const ordenats = Array.from(intervals.subarray(0, n)).sort((x, y) => x - y);
    const render = Array.from(tempsRender.subarray(0, n)).sort((x, y) => x - y);
    const pct = (v: number[], p: number) => v[Math.floor(p * (v.length - 1))] ?? 0;
    const info = motor?.renderer.info.render;
    const resum = {
      frames: n,
      'p50 (ms)': +pct(ordenats, 0.5).toFixed(1),
      'p95 (ms)': +pct(ordenats, 0.95).toFixed(1),
      'màxim (ms)': +(ordenats[n - 1] ?? 0).toFixed(1),
      'frames > 33 ms': ordenats.filter((v) => v > FRAME_LENT_MS).length,
      'render CPU p95 (ms)': +pct(render, 0.95).toFixed(2),
      detall: actiu ? actiu.nivellsDetall[actiu.idxDetall] : null,
      triangles: info?.triangles ?? 0,
      pixelRatio: motor?.renderer.getPixelRatio() ?? 0,
    };
    if (reiniciar) nMesures = 0;
    console.table(resum);
    return resum;
  };
}

// En desenvolupament, quan Vite recarrega aquest fitxer, allibera el context antic.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    desactivar();
    motor?.renderer.dispose();
    motor?.renderer.forceContextLoss();
  });
}
