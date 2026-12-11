import { useQueryClient } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { useMemo } from 'react';

import type { Resposta } from '@/api/types';
import { CONVERSES_QUERY_KEY } from '@/state/queries/converses';
import { useVida } from '@/state/store';
import { TEXTOS_COMU } from '@/theme/textos/comu';
import { triarSuggeriments } from '@/theme/textos/suggeriments';

// D49: en aclariment, fora_abast i sense_dades mostra aclariment.opcions (si n'hi ha) o 4 preguntes genèriques fixes.
export function Aclariment({ resposta }: { resposta: Resposta }) {
  const enviarPregunta = useVida((s) => s.enviarPregunta);
  const consultaEnCurs = useVida((s) => s.consultaEnCurs);
  const queryClient = useQueryClient();

  const opcions = useMemo(() => {
    if (resposta.estat === 'aclariment' && resposta.aclariment?.opcions?.length) {
      return resposta.aclariment.opcions;
    }
    return triarSuggeriments(4, resposta.pregunta);
  }, [resposta.aclariment?.opcions, resposta.estat, resposta.pregunta]);

  const titol =
    resposta.estat === 'aclariment'
      ? TEXTOS_COMU.estatsEspecials.aclarimentTitol
      : resposta.estat === 'fora_abast'
        ? TEXTOS_COMU.estatsEspecials.foraAbastTitol
        : TEXTOS_COMU.estatsEspecials.senseDadesTitol;

  const handleSelect = (pregunta: string) => {
    void enviarPregunta(pregunta, {
      onConversesInvalidated: () => {
        void queryClient.invalidateQueries({ queryKey: CONVERSES_QUERY_KEY });
      },
    });
  };

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
      <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]">
        <Sparkles className="h-3.5 w-3.5 text-[var(--amber-series)]" />
        <span>{titol}</span>
      </div>
      <p className="text-xs text-[var(--text-secondary)]">
        {TEXTOS_COMU.estatsEspecials.provaPreguntes}
      </p>
      <div className="flex flex-wrap gap-2">
        {opcions.map((opcio) => (
          <button
            key={opcio}
            type="button"
            disabled={Boolean(consultaEnCurs)}
            onClick={() => handleSelect(opcio)}
            className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-left text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {opcio}
          </button>
        ))}
      </div>
    </div>
  );
}
