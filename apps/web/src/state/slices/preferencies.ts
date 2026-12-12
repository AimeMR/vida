import type { StateCreator } from 'zustand';

import { audioQueue } from '@/voice/AudioQueue';

import type { VidaStore } from '../store';

export type MidaFont = 'small' | 'large';

export interface PreferenciesSlice {
  midaFont: MidaFont;
  respostaVeu: boolean;
  preguntarNivells: boolean;
  setMidaFont: (mida: MidaFont) => void;
  setRespostaVeu: (actiu: boolean) => void;
  setPreguntarNivells: (actiu: boolean) => void;
}

const DEFAULT_VOICE = import.meta.env.VITE_DEFAULT_VOICE === 'true';

export const createPreferenciesSlice: StateCreator<VidaStore, [], [], PreferenciesSlice> = (
  set,
) => ({
  midaFont: 'small',
  respostaVeu: DEFAULT_VOICE,
  preguntarNivells: true,

  setMidaFont: (mida) => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-font-size', mida);
    }
    set({ midaFont: mida });
  },

  setRespostaVeu: (actiu) => {
    if (actiu) {
      audioQueue.desbloquejar();
    } else {
      audioQueue.clear();
    }
    set({ respostaVeu: actiu });
  },

  setPreguntarNivells: (actiu) => {
    set({ preguntarNivells: actiu });
  },
});
