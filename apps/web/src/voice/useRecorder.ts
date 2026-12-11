// Esquelet P2 (dueño: Enric — P9 Voz). No implementa captura real en aquesta fase.

export interface RecorderState {
  gravant: boolean;
  suportat: boolean;
  iniciar: () => Promise<void>;
  aturar: () => void;
}

export function useRecorder(
  _onAudioReady: (wavBlob: Blob) => void,
  _onLevel?: (level: number) => void,
): RecorderState {
  void _onAudioReady;
  void _onLevel;

  return {
    gravant: false,
    suportat: false,
    async iniciar() {
      // Implementació pendent d'Enric (@ricky0123/vad-web → WAV 16 kHz mono)
    },
    aturar() {
      // Implementació pendent d'Enric
    },
  };
}
