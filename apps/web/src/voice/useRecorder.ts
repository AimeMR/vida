// Hook de gravació (propietari: Enric — P9-3). Embolcall React de la gravadora única
// (`voice/gravadora.ts`). L'orbe no el fa servir: crida `alternarGravacio` del slice de veu.
// Es manté per si un component (p. ex. un botó de micro) vol gravar pel seu compte.

import { useCallback, useState } from 'react';

import { aturarGravacio, iniciarGravacio, suportada } from './gravadora';

export interface RecorderState {
  gravant: boolean;
  suportat: boolean;
  iniciar: () => Promise<void>;
  aturar: () => void;
}

export function useRecorder(
  onAudioReady: (wavBlob: Blob) => void,
  onLevel?: (level: number) => void,
  onError?: (missatge: string) => void,
): RecorderState {
  const [gravant, setGravant] = useState(false);

  const iniciar = useCallback(async () => {
    setGravant(true);
    await iniciarGravacio({
      onAudio: (wav) => {
        setGravant(false);
        onAudioReady(wav);
      },
      onNivell: (nivell) => onLevel?.(nivell),
      onSenseVeu: () => setGravant(false),
      onError: (missatge) => {
        setGravant(false);
        onError?.(missatge);
      },
    });
  }, [onAudioReady, onLevel, onError]);

  const aturar = useCallback(() => {
    aturarGravacio();
    setGravant(false);
  }, []);

  return { gravant, suportat: suportada(), iniciar, aturar };
}
