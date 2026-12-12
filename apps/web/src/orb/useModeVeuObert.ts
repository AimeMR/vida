import { useVida } from '@/state/store';

/** El mode de parlar (`ModeVeu`) és obert: al xat, mentre l'usuari parla. */
export function useModeVeuObert(): boolean {
  return useVida((s) => s.layout === 'conversa' && s.estatOrbe === 'escoltant');
}
