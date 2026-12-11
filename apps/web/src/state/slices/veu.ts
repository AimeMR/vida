import type { StateCreator } from 'zustand';

import { subscribeConsultaEvents } from '@/api/sse';
import type { EventAudio } from '@/api/types';
import { TEXTOS_VEU } from '@/theme/textos/veu';
import { audioQueue } from '@/voice/AudioQueue';
import { enviarConsultaVeu } from '@/voice/enviarVeu';
import { aturarGravacio, estatGravadora, iniciarGravacio } from '@/voice/gravadora';

import { TRANSICIO_XAT_MS } from '../orbMachine';
import type { VidaStore } from '../store';

// Slice de veu (dueño: Enric — P9). Gravació amb un toc a l'orbe, enviament i àudio de resposta.

export type EstatGravacio = 'inactiva' | 'carregant' | 'gravant';

export interface VeuSlice {
  nivellAudio: number;
  veuActiva: boolean;
  estatGravacio: EstatGravacio;
  setNivellAudio: (nivell: number) => void;
  /** Toc a l'orbe: comença a gravar, o atura i envia si ja grava. */
  alternarGravacio: () => void;
  preguntarPerVeu: (audioBlob?: Blob) => Promise<void>;
  onAudio: (event: EventAudio) => void;
}

let unsubscribeVeu: (() => void) | null = null;
let transicioTimerVeu: ReturnType<typeof setTimeout> | null = null;

function aturarStreamVeu(): void {
  unsubscribeVeu?.();
  unsubscribeVeu = null;
  if (transicioTimerVeu) clearTimeout(transicioTimerVeu);
  transicioTimerVeu = null;
}

export const createVeuSlice: StateCreator<VidaStore, [], [], VeuSlice> = (set, get) => ({
  nivellAudio: 0,
  veuActiva: false,
  estatGravacio: 'inactiva',

  setNivellAudio: (nivell) => {
    set({ nivellAudio: Math.max(0, Math.min(1, nivell)) });
  },

  alternarGravacio: () => {
    if (estatGravadora() !== 'inactiva') {
      aturarGravacio();
      set({ estatGravacio: estatGravadora() });
      return;
    }
    if (get().consultaEnCurs) return; // ja hi ha una pregunta en marxa

    audioQueue.clear();
    get().netejarErrorOrbe();
    set({ estatGravacio: 'carregant', veuActiva: true, missatgeEstat: TEXTOS_VEU.preparantMicro });

    void iniciarGravacio({
      onAudio: (wav) => {
        set({ estatGravacio: 'inactiva' });
        void get().preguntarPerVeu(wav);
      },
      onNivell: (nivell) => get().setNivellAudio(nivell),
      onSenseVeu: () => {
        set({ estatGravacio: 'inactiva', veuActiva: false });
        get().setEstatOrbe('repos', TEXTOS_VEU.senseVeu);
      },
      onError: (missatge) => {
        set({ estatGravacio: 'inactiva', veuActiva: false });
        get().onErrorOrbe(missatge);
      },
    }).then(() => {
      if (estatGravadora() === 'gravant') {
        set({ estatGravacio: 'gravant' });
        get().setEstatOrbe('escoltant', TEXTOS_VEU.escoltant);
      }
    });
  },

  // Mateixos passos que `enviarPregunta` (conversa.ts, de Jose), però amb àudio: el text
  // de l'usuari arriba amb l'esdeveniment `transcripcio`, que ja pinta `onTranscripcio`.
  preguntarPerVeu: async (audioBlob) => {
    if (!audioBlob || get().consultaEnCurs) {
      set({ veuActiva: false });
      return;
    }

    aturarStreamVeu();
    const esPrimera = get().layout === 'inici';
    set({
      layout: 'conversa',
      consultaEnCurs: { consultaId: null, pregunta: '' },
    });

    if (esPrimera) {
      get().setEstatOrbe('transicio_al_xat', null);
      transicioTimerVeu = setTimeout(() => {
        if (get().estatOrbe === 'transicio_al_xat') get().setEstatOrbe('processant');
        transicioTimerVeu = null;
      }, TRANSICIO_XAT_MS);
    } else {
      get().setEstatOrbe('processant', null);
    }

    const fallar = (missatge: string) => {
      set({ consultaEnCurs: null, veuActiva: false });
      get().onErrorOrbe(missatge);
      aturarStreamVeu();
    };

    try {
      const creada = await enviarConsultaVeu(audioBlob, {
        conversaId: get().conversaId,
        respostaVeu: get().respostaVeu,
      });

      set({
        conversaId: creada.conversa_id,
        consultaEnCurs: { consultaId: creada.consulta_id, pregunta: '' },
      });

      unsubscribeVeu = subscribeConsultaEvents(creada.consulta_id, creada.events_url, {
        onTranscripcio: (ev) => {
          const abans = get().missatges.length;
          get().onTranscripcio(ev);
          // Pegat temporal: `onTranscripcio` (conversa.ts) no afegeix la bombolla si el mateix
          // text ja surt en algun missatge anterior de la conversa. Amb veu, la pregunta repetida
          // ha d'aparèixer igualment. Treure quan Jose ho arregli (petició enviada).
          if (get().missatges.length === abans) {
            set((state) => ({
              missatges: [
                ...state.missatges,
                {
                  id: `usr_veu_${Date.now()}`,
                  rol: 'usuari',
                  text: ev.text,
                  creada: new Date().toISOString(),
                },
              ],
            }));
          }
          set({
            consultaEnCurs: { consultaId: creada.consulta_id, pregunta: ev.text },
            ultimaPregunta: ev.text,
          });
        },
        onEstat: (ev) => get().onEstat(ev),
        onAudio: (ev) => get().onAudio(ev),
        onResultat: (ev) => get().onResultat(ev),
        onFi: (ev) => {
          get().onFi(ev);
          set({ veuActiva: false });
          aturarStreamVeu();
        },
        onError: (ev) => fallar(ev.error.missatge),
      });
    } catch (err) {
      fallar(err instanceof Error ? err.message : TEXTOS_VEU.errorEnviament);
    }
  },

  onAudio: (event) => {
    if (!get().respostaVeu) return;
    audioQueue.enqueue({
      ordre: event.ordre,
      text: event.text,
      audioUrl: event.audio_url,
    });
    if (get().estatOrbe !== 'parlant') {
      get().setEstatOrbe('parlant');
    }
  },
});
