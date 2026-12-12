import type { StateCreator } from 'zustand';

import { audioQueue } from '@/voice/AudioQueue';

import type { VidaStore } from '../store';

export type MidaFont = 'small' | 'large';
export type TemaApp = 'light' | 'dark';

export interface PreferenciesSlice {
  midaFont: MidaFont;
  tema: TemaApp;
  mostrarBarretina: boolean;
  respostaVeu: boolean;
  preguntarNivells: boolean;
  /** Botó «Comprova-ho» (docs/23): es manté en passar de la pantalla d'inici al xat. */
  modeComprovar: boolean;
  setMidaFont: (mida: MidaFont) => void;
  setTema: (tema: TemaApp) => void;
  toggleTema: () => void;
  setMostrarBarretina: (actiu: boolean) => void;
  setRespostaVeu: (actiu: boolean) => void;
  setPreguntarNivells: (actiu: boolean) => void;
  setModeComprovar: (actiu: boolean) => void;
}

const DEFAULT_VOICE = import.meta.env.VITE_DEFAULT_VOICE === 'true';

function aplicarTemaDom(tema: TemaApp): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', tema);
  }
}

export const createPreferenciesSlice: StateCreator<VidaStore, [], [], PreferenciesSlice> = (
  set,
  get,
) => ({
  midaFont: 'small',
  tema: 'light',
  mostrarBarretina: true,
  respostaVeu: DEFAULT_VOICE,
  preguntarNivells: true,
  modeComprovar: false,

  setMidaFont: (mida) => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-font-size', mida);
    }
    set({ midaFont: mida });
  },

  setTema: (tema) => {
    aplicarTemaDom(tema);
    set({ tema });
  },

  toggleTema: () => {
    const seguent: TemaApp = get().tema === 'dark' ? 'light' : 'dark';
    aplicarTemaDom(seguent);
    set({ tema: seguent });
  },

  setMostrarBarretina: (actiu) => {
    set({ mostrarBarretina: actiu });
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

  setModeComprovar: (actiu) => {
    set({ modeComprovar: actiu });
  },
});
