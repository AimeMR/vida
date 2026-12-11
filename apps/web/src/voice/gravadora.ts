// Gravadora única de l'app (dueño: Enric — P9-3).
//
// Una sola sessió de micròfon compartida per tots els orbes: qualsevol toc l'obre o la tanca.
// - vad-web (Silero v5) detecta la veu i talla sol després de 1,2 s de silenci.
// - Un segon toc atura i envia el que s'ha dit; sense veu detectada → `onSenseVeu`.
// - Límit dur de 30 s (el backend rebutja més).
// - Surt un WAV 16 kHz mono (float32), que el backend accepta.
//
// Fitxers del model: en desenvolupament es serveixen des de node_modules (sense xarxa);
// en un build de producció, des del CDN per defecte de vad-web.

import { MicVAD, utils } from '@ricky0123/vad-web';

import { TEXTOS_VEU } from '@/theme/textos/veu';

const SILENCI_MS = 1200;
const DURADA_MAXIMA_MS = 30_000;
const MS_PER_FRAME_V5 = 32; // 512 mostres a 16 kHz

const ASSETS_LOCALS = {
  baseAssetPath: '/node_modules/@ricky0123/vad-web/dist/',
  onnxWASMBasePath: '/node_modules/.pnpm/onnxruntime-web@1.14.0/node_modules/onnxruntime-web/dist/',
};

export interface CallbacksGravacio {
  onAudio: (wav: Blob) => void;
  onNivell: (nivell: number) => void;
  onSenseVeu: () => void;
  onError: (missatge: string) => void;
}

type Estat = 'inactiva' | 'carregant' | 'gravant';

let estat: Estat = 'inactiva';
let vad: MicVAD | null = null;
let callbacks: CallbacksGravacio | null = null;
let haParlat = false;
let enviat = false;
let temporitzador: ReturnType<typeof setTimeout> | null = null;

export function estatGravadora(): Estat {
  return estat;
}

export function suportada(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

export async function iniciarGravacio(cb: CallbacksGravacio): Promise<void> {
  if (estat !== 'inactiva') return;
  if (!suportada()) {
    cb.onError(TEXTOS_VEU.microNoSuportat);
    return;
  }

  estat = 'carregant';
  callbacks = cb;
  haParlat = false;
  enviat = false;

  try {
    vad = await MicVAD.new({
      model: 'v5',
      ...(import.meta.env.DEV ? ASSETS_LOCALS : {}),
      redemptionFrames: Math.round(SILENCI_MS / MS_PER_FRAME_V5),
      submitUserSpeechOnPause: true,
      onSpeechStart: () => {
        haParlat = true;
      },
      onSpeechEnd: (audio: Float32Array) => {
        acabar(audio);
      },
      onFrameProcessed: (_probabilitats, frame: Float32Array) => {
        callbacks?.onNivell(nivellRms(frame));
      },
    });
  } catch (err) {
    netejar();
    cb.onError(missatgeError(err));
    return;
  }

  // Si mentrestant han tornat a tocar per cancel·lar, no arrenquem.
  if (estat !== 'carregant') {
    netejar();
    return;
  }

  vad.start();
  estat = 'gravant';
  temporitzador = setTimeout(aturarGravacio, DURADA_MAXIMA_MS);
}

/** Segon toc o límit de 30 s: envia el que s'ha dit, o avisa que no hi havia veu. */
export function aturarGravacio(): void {
  if (estat === 'carregant') {
    estat = 'inactiva'; // `iniciarGravacio` ho veurà en acabar de carregar
    return;
  }
  if (estat !== 'gravant' || !vad) return;

  if (haParlat) {
    vad.pause(); // amb submitUserSpeechOnPause dispara onSpeechEnd amb l'àudio
  }
  if (!enviat) {
    const cb = callbacks;
    netejar();
    cb?.onSenseVeu();
  }
}

function acabar(audio: Float32Array): void {
  if (enviat) return;
  enviat = true;
  const cb = callbacks;
  const wav = new Blob([utils.encodeWAV(audio)], { type: 'audio/wav' });
  netejar();
  cb?.onAudio(wav);
}

function netejar(): void {
  if (temporitzador) clearTimeout(temporitzador);
  temporitzador = null;
  const actual = vad;
  vad = null;
  estat = 'inactiva';
  callbacks?.onNivell(0);
  callbacks = null;
  actual?.destroy(); // allibera el micròfon
}

function nivellRms(frame: Float32Array): number {
  let suma = 0;
  for (let i = 0; i < frame.length; i++) {
    const v = frame[i] ?? 0;
    suma += v * v;
  }
  const rms = Math.sqrt(suma / Math.max(frame.length, 1));
  return Math.min(1, rms * 8);
}

function missatgeError(err: unknown): string {
  const nom = err instanceof DOMException ? err.name : '';
  if (nom === 'NotAllowedError' || nom === 'SecurityError') return TEXTOS_VEU.microDenegat;
  if (nom === 'NotFoundError' || nom === 'OverconstrainedError') return TEXTOS_VEU.microNoTrobat;
  return TEXTOS_VEU.errorGravacio;
}
