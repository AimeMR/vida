import type { StateCreator } from 'zustand';

import { apiClient } from '@/api/client';
import { subscribeConsultaEvents } from '@/api/sse';
import type { EventAudio, FrasePont, Resposta } from '@/api/types';
import { TEXTOS_VEU } from '@/theme/textos/veu';
import { audioQueue } from '@/voice/AudioQueue';
import { enviarConsultaVeu, sintetitzarText } from '@/voice/enviarVeu';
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
  /** «Torna-ho a dir»: torna a fer sonar una resposta (per defecte, l'última). */
  tornarADir: (consultaId?: string) => void;
}

let unsubscribeVeu: (() => void) | null = null;
let transicioTimerVeu: ReturnType<typeof setTimeout> | null = null;
// Resposta d'una pregunta per veu: es parla sempre (preguntes per text: preferència `respostaVeu`).
let respostaPerVeu = false;
// El backend envia `fi` just després de l'últim `audio`, quan encara sona: l'orbe es queda
// en `parlant` fins que la cua acaba.
let fiRebut = true;

// Frases pont (E10): si la resposta triga, en sona una a 1,2 s i una altra a 9 s.
const PONT_RETARDS_MS = [1200, 9000];
let frasesPont: FrasePont[] = [];
let carregantPonts = false;
let pontTimers: ReturnType<typeof setTimeout>[] = [];
let darrerPont = -1;

function carregarFrasesPont(): void {
  if (frasesPont.length > 0 || carregantPonts) return;
  carregantPonts = true;
  apiClient
    .llistarFrasesPont()
    .then((llista) => {
      frasesPont = llista;
      audioQueue.precarregarPonts(llista.map((f) => f.audio_url));
    })
    .catch(() => {
      // sense frases pont: l'app calla mentre pensa, com abans
    })
    .finally(() => {
      carregantPonts = false;
    });
}

function cancelarPonts(): void {
  for (const t of pontTimers) clearTimeout(t);
  pontTimers = [];
}

function programarPonts(): void {
  cancelarPonts();
  pontTimers = PONT_RETARDS_MS.map((ms) => setTimeout(sonarPont, ms));
}

function sonarPont(): void {
  if (frasesPont.length === 0) return;
  let i = Math.floor(Math.random() * frasesPont.length);
  if (i === darrerPont && frasesPont.length > 1) i = (i + 1) % frasesPont.length;
  darrerPont = i;
  const frase = frasesPont[i];
  if (frase) void audioQueue.reproduirPont(frase.audio_url);
}

function aturarStreamVeu(): void {
  unsubscribeVeu?.();
  unsubscribeVeu = null;
  if (transicioTimerVeu) clearTimeout(transicioTimerVeu);
  transicioTimerVeu = null;
  cancelarPonts();
}

export const createVeuSlice: StateCreator<VidaStore, [], [], VeuSlice> = (set, get) => {
  audioQueue.onNivell((nivell) => get().setNivellAudio(nivell));
  // Només en desenvolupament: provar «Torna-ho a dir» des de la consola fins que hi hagi botó.
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).vidaTornarADir = () => get().tornarADir();
  }
  audioQueue.onEmpty(() => {
    if (fiRebut && get().estatOrbe === 'parlant') get().setEstatOrbe('repos', null);
  });

  return {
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

      audioQueue.desbloquejar(); // som dins del toc: el navegador deixa crear l'àudio
      audioQueue.clear(); // si l'orbe parlava, calla per escoltar
      cancelarPonts();
      carregarFrasesPont(); // la 1a vegada: es baixen mentre l'usuari parla
      get().netejarErrorOrbe();
      set({
        estatGravacio: 'carregant',
        veuActiva: true,
        missatgeEstat: TEXTOS_VEU.preparantMicro,
      });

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
      audioQueue.reiniciar();
      respostaPerVeu = true;
      fiRebut = false;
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
        fiRebut = true;
        respostaPerVeu = false;
        audioQueue.clear();
        set({ consultaEnCurs: null, veuActiva: false });
        get().onErrorOrbe(missatge);
        aturarStreamVeu();
      };

      try {
        const creada = await enviarConsultaVeu(audioBlob, {
          conversaId: get().conversaId,
          respostaVeu: true,
        });

        set({
          conversaId: creada.conversa_id,
          consultaEnCurs: { consultaId: creada.consulta_id, pregunta: '' },
        });
        programarPonts(); // es cancel·len quan arriba la primera frase de la resposta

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
          onResultat: (ev) => {
            cancelarPonts(); // la resposta ja és a la pantalla: cap frase pont més
            get().onResultat(ev);
          },
          onFi: (ev) => {
            fiRebut = true;
            respostaPerVeu = false; // tots els `audio` arriben abans de `fi`
            get().onFi(ev); // posa l'orbe en `repos`…
            if (audioQueue.isPlaying()) get().setEstatOrbe('parlant', null); // …però encara parla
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
      cancelarPonts();
      if (!get().respostaVeu && !respostaPerVeu) return;
      audioQueue.enqueue({
        ordre: event.ordre,
        text: event.text,
        audioUrl: event.audio_url,
      });
      if (get().estatOrbe !== 'parlant') {
        get().setEstatOrbe('parlant');
      }
    },

    tornarADir: (consultaId) => {
      if (get().consultaEnCurs || estatGravadora() !== 'inactiva') return;
      let resposta: Resposta | null = null;
      for (const m of [...get().missatges].reverse()) {
        if (m.rol !== 'assistent') continue;
        if (!consultaId || m.resposta.consulta_id === consultaId) {
          resposta = m.resposta;
          break;
        }
      }
      if (!resposta) return;

      fiRebut = true; // quan la cua acabi, l'orbe torna a `repos`
      // Amb veu: el MP3 sencer de la resposta. Sense veu: es sintetitza el text ara.
      audioQueue.repetir(resposta.audio_url ?? sintetitzarText(resposta.text_resposta));
      get().setEstatOrbe('parlant', null);
    },
  };
};
