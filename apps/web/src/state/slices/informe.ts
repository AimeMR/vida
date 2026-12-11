import type { StateCreator } from 'zustand';

import type { VidaStore } from '../store';

// Esquelet P2 (dueño: Gerard — P14 Informe PDF).

export interface InformeSlice {
  informeDialogConsultaId: string | null;
  informeActiuId: string | null;
  obrirInformeDialog: (consultaId: string, informeId?: string | null) => void;
  tancarInformeDialog: () => void;
  setInformeActiu: (informeId: string | null) => void;
}

export const createInformeSlice: StateCreator<VidaStore, [], [], InformeSlice> = (set) => ({
  informeDialogConsultaId: null,
  informeActiuId: null,

  obrirInformeDialog: (consultaId, informeId = null) => {
    set({
      informeDialogConsultaId: consultaId,
      informeActiuId: informeId,
    });
  },

  tancarInformeDialog: () => {
    set({
      informeDialogConsultaId: null,
      informeActiuId: null,
    });
  },

  setInformeActiu: (informeId) => {
    set({ informeActiuId: informeId });
  },
});
