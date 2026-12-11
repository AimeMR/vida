import type { StateCreator } from 'zustand';

import type { EventAudio } from '@/api/types';
import { audioQueue } from '@/voice/AudioQueue';

import type { VidaStore } from '../store';

// Esquelet P2 (dueño: Enric — P9 Voz). Preparat per rebre àudio i nivell de micro.

export interface VeuSlice {
  nivellAudio: number;
  veuActiva: boolean;
  setNivellAudio: (nivell: number) => void;
  preguntarPerVeu: (audioBlob?: Blob) => Promise<void>;
  onAudio: (event: EventAudio) => void;
}

export const createVeuSlice: StateCreator<VidaStore, [], [], VeuSlice> = (set, get) => ({
  nivellAudio: 0,
  veuActiva: false,

  setNivellAudio: (nivell) => {
    set({ nivellAudio: Math.max(0, Math.min(1, nivell)) });
  },

  preguntarPerVeu: async (audioBlob) => {
    void audioBlob;
    // Implementació completa a càrrec d'Enric (P9: POST /consultes/veu + vad-web)
    set({ veuActiva: false });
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
