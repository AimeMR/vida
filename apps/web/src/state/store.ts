import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { type ArtefactesSlice, createArtefactesSlice } from './slices/artefactes';
import { type ConversaSlice, createConversaSlice } from './slices/conversa';
import { createInformeSlice, type InformeSlice } from './slices/informe';
import { createOrbeSlice, type OrbeSlice } from './slices/orbe';
import { createPreferenciesSlice, type PreferenciesSlice } from './slices/preferencies';
import { createVeuSlice, type VeuSlice } from './slices/veu';

export type VidaStore = ConversaSlice &
  ArtefactesSlice &
  OrbeSlice &
  PreferenciesSlice &
  VeuSlice &
  InformeSlice;

export const useVida = create<VidaStore>()(
  persist(
    (...args) => ({
      ...createConversaSlice(...args),
      ...createArtefactesSlice(...args),
      ...createOrbeSlice(...args),
      ...createPreferenciesSlice(...args),
      ...createVeuSlice(...args),
      ...createInformeSlice(...args),
    }),
    {
      name: 'vida-preferencies',
      partialize: (state) => ({
        midaFont: state.midaFont,
        tema: state.tema,
        mostrarBarretina: state.mostrarBarretina,
        respostaVeu: state.respostaVeu,
        preguntarNivells: state.preguntarNivells,
      }),
    },
  ),
);
