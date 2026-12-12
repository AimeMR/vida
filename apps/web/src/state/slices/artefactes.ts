import type { StateCreator } from 'zustand';

import type { ModeMapa, Resposta } from '@/api/types';

import type { VidaStore } from '../store';

export type VistaArtefacte = 'bombolla' | 'dret' | 'pantalla_completa';

export interface OrdreTaula {
  camp: string;
  desc: boolean;
}

export interface ArtefacteEstat {
  consultaId: string;
  specActivaId: string;
  nivellActiu: string | null;
  cercaTaula: string;
  ordreTaula: OrdreTaula | null;
  modeMapa: ModeMapa;
  vista: VistaArtefacte;
}

export interface ArtefactesSlice {
  artefactes: Record<string, ArtefacteEstat>;
  panellDretConsultaId: string | null;
  pantallaCompletaConsultaId: string | null;
  registrarArtefacte: (resposta: Resposta) => void;
  canviarSpecActiva: (consultaId: string, specId: string) => void;
  canviarNivellActiu: (consultaId: string, nivell: string, principalSpecId?: string) => void;
  setCercaTaula: (consultaId: string, cerca: string) => void;
  setOrdreTaula: (consultaId: string, ordre: OrdreTaula | null) => void;
  setModeMapa: (consultaId: string, mode: ModeMapa) => void;
  obrirPanellDret: (consultaId: string) => void;
  tancarPanellDret: () => void;
  obrirPantallaCompleta: (consultaId: string) => void;
  tancarPantallaCompleta: () => void;
  netejarOverlays: () => void;
}

function defaultArtefacte(resposta: Resposta): ArtefacteEstat {
  const principal = resposta.visualitzacio?.principal;
  const perNivell = resposta.visualitzacio?.per_nivell;
  const modeMapa: ModeMapa = principal?.opcions?.mode_mapa ?? 'coropleta';

  return {
    consultaId: resposta.consulta_id,
    specActivaId: principal?.id ?? 'taula',
    nivellActiu: perNivell && perNivell.length > 0 ? (perNivell[0]?.nivell ?? null) : null,
    cercaTaula: '',
    ordreTaula: null,
    modeMapa,
    vista: 'bombolla',
  };
}

export const createArtefactesSlice: StateCreator<VidaStore, [], [], ArtefactesSlice> = (set) => ({
  artefactes: {},
  panellDretConsultaId: null,
  pantallaCompletaConsultaId: null,

  registrarArtefacte: (resposta) => {
    set((state) => {
      if (state.artefactes[resposta.consulta_id]) {
        return state;
      }
      return {
        artefactes: {
          ...state.artefactes,
          [resposta.consulta_id]: defaultArtefacte(resposta),
        },
      };
    });
  },

  canviarSpecActiva: (consultaId, specId) => {
    set((state) => {
      const current = state.artefactes[consultaId];
      if (!current) return state;
      return {
        artefactes: {
          ...state.artefactes,
          [consultaId]: { ...current, specActivaId: specId },
        },
      };
    });
  },

  canviarNivellActiu: (consultaId, nivell, principalSpecId) => {
    set((state) => {
      const current = state.artefactes[consultaId];
      if (!current) return state;
      return {
        artefactes: {
          ...state.artefactes,
          [consultaId]: {
            ...current,
            nivellActiu: nivell,
            specActivaId: principalSpecId ?? current.specActivaId,
            cercaTaula: '',
            ordreTaula: null,
          },
        },
      };
    });
  },

  setCercaTaula: (consultaId, cerca) => {
    set((state) => {
      const current = state.artefactes[consultaId];
      if (!current) return state;
      return {
        artefactes: {
          ...state.artefactes,
          [consultaId]: { ...current, cercaTaula: cerca },
        },
      };
    });
  },

  setOrdreTaula: (consultaId, ordre) => {
    set((state) => {
      const current = state.artefactes[consultaId];
      if (!current) return state;
      return {
        artefactes: {
          ...state.artefactes,
          [consultaId]: { ...current, ordreTaula: ordre },
        },
      };
    });
  },

  setModeMapa: (consultaId, mode) => {
    set((state) => {
      const current = state.artefactes[consultaId];
      if (!current) return state;
      return {
        artefactes: {
          ...state.artefactes,
          [consultaId]: { ...current, modeMapa: mode },
        },
      };
    });
  },

  obrirPanellDret: (consultaId) => {
    set((state) => {
      const prevId = state.panellDretConsultaId;
      const nextArtefactes = { ...state.artefactes };
      if (prevId && nextArtefactes[prevId]) {
        nextArtefactes[prevId] = { ...nextArtefactes[prevId], vista: 'bombolla' };
      }
      if (nextArtefactes[consultaId]) {
        nextArtefactes[consultaId] = { ...nextArtefactes[consultaId], vista: 'dret' };
      }
      return {
        artefactes: nextArtefactes,
        panellDretConsultaId: consultaId,
        pantallaCompletaConsultaId: null,
      };
    });
  },

  tancarPanellDret: () => {
    set((state) => {
      const prevId = state.panellDretConsultaId;
      if (!prevId) return state;
      const nextArtefactes = { ...state.artefactes };
      if (nextArtefactes[prevId]) {
        nextArtefactes[prevId] = { ...nextArtefactes[prevId], vista: 'bombolla' };
      }
      return {
        artefactes: nextArtefactes,
        panellDretConsultaId: null,
      };
    });
  },

  obrirPantallaCompleta: (consultaId) => {
    set((state) => {
      const nextArtefactes = { ...state.artefactes };
      if (nextArtefactes[consultaId]) {
        nextArtefactes[consultaId] = {
          ...nextArtefactes[consultaId],
          vista: 'pantalla_completa',
        };
      }
      return {
        artefactes: nextArtefactes,
        pantallaCompletaConsultaId: consultaId,
      };
    });
  },

  tancarPantallaCompleta: () => {
    set((state) => {
      const prevId = state.pantallaCompletaConsultaId;
      if (!prevId) return state;
      const nextArtefactes = { ...state.artefactes };
      if (nextArtefactes[prevId]) {
        const backToRight = state.panellDretConsultaId === prevId;
        nextArtefactes[prevId] = {
          ...nextArtefactes[prevId],
          vista: backToRight ? 'dret' : 'bombolla',
        };
      }
      return {
        artefactes: nextArtefactes,
        pantallaCompletaConsultaId: null,
      };
    });
  },

  netejarOverlays: () => {
    set((state) => {
      const nextArtefactes: Record<string, ArtefacteEstat> = {};
      for (const [id, item] of Object.entries(state.artefactes)) {
        nextArtefactes[id] = { ...item, vista: 'bombolla' };
      }
      return {
        artefactes: nextArtefactes,
        panellDretConsultaId: null,
        pantallaCompletaConsultaId: null,
      };
    });
  },
});
