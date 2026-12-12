import type { StateCreator } from 'zustand';

import { apiClient, USE_MOCKS } from '@/api/client';
import { type MockFixtureVariant, setPendingMockVariant } from '@/api/mocks/mockService';
import { subscribeConsultaEvents } from '@/api/sse';
import type {
  Conversa,
  EventFi,
  EventResultat,
  EventTranscripcio,
  ModeConsulta,
  Resposta,
  SeleccioNivells,
  TipusGrafic,
} from '@/api/types';
import { audioQueue } from '@/voice/AudioQueue';

import { TRANSICIO_XAT_MS } from '../orbMachine';
import type { VidaStore } from '../store';

export type LayoutApp = 'inici' | 'conversa';
export type VistaConversa = 'xat' | 'grafics';

export type MissatgeXat =
  | { id: string; rol: 'usuari'; text: string; creada: string }
  | { id: string; rol: 'assistent'; resposta: Resposta };

export interface OpcionsPregunta {
  tipusPreferit?: TipusGrafic | null;
  fontPreferida?: string | null;
  nivells?: SeleccioNivells | null;
  consultaOrigenId?: string | null;
  preguntarNivells?: boolean;
  textBombolla?: string;
  mockVariant?: MockFixtureVariant;
  /** Modo comprobador (A29, `docs/23`): la frase es una afirmación para comprobar. */
  mode?: ModeConsulta;
  onConversesInvalidated?: () => void;
}

export interface OpcionsRespondreNivells {
  recordar?: boolean;
  textBombolla?: string;
  onConversesInvalidated?: () => void;
}

export interface ConsultaEnCurs {
  consultaId: string | null;
  pregunta: string;
}

export interface ConversaSlice {
  layout: LayoutApp;
  vistaConversa: VistaConversa;
  consultaRessaltadaId: string | null;
  conversaId: string | null;
  missatges: MissatgeXat[];
  consultaEnCurs: ConsultaEnCurs | null;
  sidebarOberta: boolean;
  ultimaPregunta: string | null;
  nivellsRecordats: SeleccioNivells | null;
  enviarPregunta: (pregunta: string, opcions?: OpcionsPregunta) => Promise<void>;
  respondreNivells: (
    consultaOrigenId: string,
    preguntaOriginal: string,
    seleccio: SeleccioNivells,
    opcions?: OpcionsRespondreNivells,
  ) => Promise<void>;
  novaConversa: () => void;
  carregarConversa: (conversa: Conversa, vista?: VistaConversa) => void;
  setVistaConversa: (vista: VistaConversa) => void;
  obrirRespostaAlXat: (consultaId: string) => void;
  netejarConsultaRessaltada: () => void;
  onTranscripcio: (event: EventTranscripcio) => void;
  onResultat: (resposta: EventResultat) => void;
  onFi: (event: EventFi) => void;
  toggleSidebar: () => void;
  setSidebarOberta: (oberta: boolean) => void;
}

let activeUnsubscribe: (() => void) | null = null;
let activeInvalidator: (() => void) | null = null;
let transicioTimer: ReturnType<typeof setTimeout> | null = null;

function stopActiveStream(): void {
  if (activeUnsubscribe) {
    activeUnsubscribe();
    activeUnsubscribe = null;
  }
  if (transicioTimer) {
    clearTimeout(transicioTimer);
    transicioTimer = null;
  }
}

export const createConversaSlice: StateCreator<VidaStore, [], [], ConversaSlice> = (set, get) => ({
  layout: 'inici',
  vistaConversa: 'xat',
  consultaRessaltadaId: null,
  conversaId: null,
  missatges: [],
  consultaEnCurs: null,
  sidebarOberta: true,
  ultimaPregunta: null,
  nivellsRecordats: null,

  enviarPregunta: async (preguntaRaw, opcions) => {
    const pregunta = preguntaRaw.trim();
    if (!pregunta || get().consultaEnCurs) return;

    stopActiveStream();
    activeInvalidator = opcions?.onConversesInvalidated ?? null;

    const esPrimera = get().layout === 'inici';
    const textUsuari = opcions?.textBombolla?.trim() || pregunta;
    const userMsg: MissatgeXat = {
      id: `usr_${Date.now()}`,
      rol: 'usuari',
      text: textUsuari,
      creada: new Date().toISOString(),
    };

    set((state) => ({
      layout: 'conversa',
      vistaConversa: 'xat',
      consultaRessaltadaId: null,
      missatges: [...state.missatges, userMsg],
      consultaEnCurs: { consultaId: null, pregunta },
      ultimaPregunta: pregunta,
    }));

    if (esPrimera) {
      get().setEstatOrbe('transicio_al_xat', null);
      transicioTimer = setTimeout(() => {
        if (get().estatOrbe === 'transicio_al_xat') {
          get().setEstatOrbe('processant');
        }
        transicioTimer = null;
      }, TRANSICIO_XAT_MS);
    } else {
      get().setEstatOrbe('processant', null);
    }

    try {
      if (USE_MOCKS) {
        setPendingMockVariant(opcions?.mockVariant ?? 'equilibrat');
      }
      const respostaVeu = get().respostaVeu;
      if (respostaVeu) {
        audioQueue.desbloquejar();
        audioQueue.reiniciar();
      }
      const nivellsEfectius =
        opcions?.nivells !== undefined ? opcions.nivells : get().nivellsRecordats;
      const preguntarNivells =
        opcions?.preguntarNivells !== undefined
          ? opcions.preguntarNivells
          : nivellsEfectius
            ? false
            : get().preguntarNivells;

      const creada = await apiClient.crearConsulta({
        pregunta,
        conversa_id: get().conversaId,
        resposta_veu: respostaVeu,
        tipus_preferit: opcions?.tipusPreferit ?? null,
        font_preferida: opcions?.fontPreferida ?? null,
        nivells: nivellsEfectius ?? null,
        consulta_origen_id: opcions?.consultaOrigenId ?? null,
        preguntar_nivells: preguntarNivells,
        mode: opcions?.mode ?? 'preguntar',
      });

      set({
        conversaId: creada.conversa_id,
        consultaEnCurs: { consultaId: creada.consulta_id, pregunta },
      });

      activeUnsubscribe = subscribeConsultaEvents(creada.consulta_id, creada.events_url, {
        onTranscripcio: (ev) => get().onTranscripcio(ev),
        onEstat: (ev) => get().onEstat(ev),
        onAudio: (ev) => get().onAudio(ev),
        onResultat: (ev) => get().onResultat(ev),
        onFi: (ev) => get().onFi(ev),
        onError: (ev) => {
          set({ consultaEnCurs: null });
          get().onErrorOrbe(ev.error.missatge);
          stopActiveStream();
        },
      });
    } catch (err) {
      const missatge =
        err instanceof Error ? err.message : 'No s’ha pogut connectar amb el servidor.';
      set({ consultaEnCurs: null });
      get().onErrorOrbe(missatge);
      stopActiveStream();
    }
  },

  respondreNivells: async (consultaOrigenId, preguntaOriginal, seleccio, opcions) => {
    if (opcions?.recordar) {
      set({ nivellsRecordats: seleccio });
    }
    await get().enviarPregunta(preguntaOriginal, {
      consultaOrigenId,
      nivells: seleccio,
      preguntarNivells: false,
      textBombolla: opcions?.textBombolla,
      onConversesInvalidated: opcions?.onConversesInvalidated,
    });
  },

  novaConversa: () => {
    stopActiveStream();
    audioQueue.clear();
    get().netejarOverlays();
    get().netejarErrorOrbe();
    set({
      layout: 'inici',
      vistaConversa: 'xat',
      consultaRessaltadaId: null,
      conversaId: null,
      missatges: [],
      consultaEnCurs: null,
      ultimaPregunta: null,
      nivellsRecordats: null,
    });
  },

  carregarConversa: (conversa, vista = 'xat') => {
    stopActiveStream();
    audioQueue.clear();
    get().netejarOverlays();
    get().netejarErrorOrbe();

    const missatges: MissatgeXat[] = [];
    for (const resposta of conversa.consultes) {
      missatges.push({
        id: `usr_${resposta.consulta_id}`,
        rol: 'usuari',
        text: resposta.pregunta,
        creada: resposta.creada ?? new Date().toISOString(),
      });
      missatges.push({
        id: `ast_${resposta.consulta_id}`,
        rol: 'assistent',
        resposta,
      });
      get().registrarArtefacte(resposta);
    }

    const lastConsulta = conversa.consultes[conversa.consultes.length - 1];
    set({
      layout: missatges.length > 0 ? 'conversa' : 'inici',
      vistaConversa: missatges.length > 0 ? vista : 'xat',
      consultaRessaltadaId: null,
      conversaId: conversa.conversa_id,
      missatges,
      consultaEnCurs: null,
      ultimaPregunta: lastConsulta?.pregunta ?? null,
      nivellsRecordats: null,
    });
  },

  setVistaConversa: (vista) => {
    set({
      vistaConversa: vista,
      ...(vista === 'grafics' ? { consultaRessaltadaId: null } : {}),
    });
  },

  obrirRespostaAlXat: (consultaId) => {
    set({
      vistaConversa: 'xat',
      consultaRessaltadaId: consultaId,
    });
  },

  netejarConsultaRessaltada: () => {
    set({ consultaRessaltadaId: null });
  },

  onTranscripcio: (event) => {
    set((state) => {
      const ultim = state.missatges[state.missatges.length - 1];
      if (ultim?.rol === 'usuari' && ultim.text === event.text) {
        return state;
      }
      return {
        missatges: [
          ...state.missatges,
          {
            id: `usr_tr_${Date.now()}`,
            rol: 'usuari',
            text: event.text,
            creada: new Date().toISOString(),
          },
        ],
        ultimaPregunta: event.text,
      };
    });
  },

  onResultat: (resposta) => {
    get().registrarArtefacte(resposta);
    set((state) => ({
      layout: 'conversa',
      conversaId: resposta.conversa_id,
      missatges: [
        ...state.missatges,
        {
          id: `ast_${resposta.consulta_id}`,
          rol: 'assistent',
          resposta,
        },
      ],
    }));
  },

  onFi: (event) => {
    void event;
    stopActiveStream();
    set({ consultaEnCurs: null });
    if (!audioQueue.isPlaying()) {
      get().setEstatOrbe('repos', null);
    }
    activeInvalidator?.();
    activeInvalidator = null;
  },

  toggleSidebar: () => {
    set((state) => ({ sidebarOberta: !state.sidebarOberta }));
  },

  setSidebarOberta: (oberta) => {
    set({ sidebarOberta: oberta });
  },
});
