import type { Comprovacio } from '@/api/types';
import { TEXTOS_COMPROVACIO } from '@/theme/textos/comprovacio';

/** El texto sin la etiqueta que el backend pone delante («**No és correcte.** …»). */
export function textSenseEtiqueta(text: string, comprovacio: Comprovacio): string {
  const etiqueta = TEXTOS_COMPROVACIO.veredicte[comprovacio.veredicte];
  const prefix = `**${etiqueta}.**`;
  return text.startsWith(prefix) ? text.slice(prefix.length).trimStart() : text;
}
