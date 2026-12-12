import { useQueryClient } from '@tanstack/react-query';
import { ArrowUp, BadgeCheck } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import type { TipusGrafic } from '@/api/types';
import { Button } from '@/components/ui/button';
import { CONVERSES_QUERY_KEY } from '@/state/queries/converses';
import { useVida } from '@/state/store';
import { TEXTOS_COMPROVACIO } from '@/theme/textos/comprovacio';
import { TEXTOS_COMU } from '@/theme/textos/comu';

import { FontInput } from './FontInput';
import { NivellsSelector } from './NivellsSelector';
import { VizSelector } from './VizSelector';

export function TextComposer({
  dropdownSide = 'top',
  ample = false,
}: {
  dropdownSide?: 'top' | 'bottom';
  /** Al xat: tan ample com la conversa (si no, 840 px com a l'inici). */
  ample?: boolean;
}) {
  const [text, setText] = useState('');
  const [tipusPreferit, setTipusPreferit] = useState<TipusGrafic | null>(null);
  const [fontPreferida, setFontPreferida] = useState<string | null>(null);

  const comprovar = useVida((s) => s.modeComprovar);
  const setComprovar = useVida((s) => s.setModeComprovar);
  const enviarPregunta = useVida((s) => s.enviarPregunta);
  const consultaEnCurs = useVida((s) => s.consultaEnCurs);
  const queryClient = useQueryClient();

  const busy = Boolean(consultaEnCurs);
  const canSend = text.trim().length > 0 && !busy;

  const handleSubmit = (ev: FormEvent) => {
    ev.preventDefault();
    if (!canSend) return;
    const pregunta = text.trim();
    setText('');

    void enviarPregunta(pregunta, {
      tipusPreferit,
      fontPreferida,
      mode: comprovar ? 'comprovar' : 'preguntar',
      onConversesInvalidated: () => {
        void queryClient.invalidateQueries({ queryKey: CONVERSES_QUERY_KEY });
      },
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`mx-auto w-full px-4 pb-5 pt-2 ${ample ? 'max-w-none' : 'max-w-[840px]'}`}
    >
      <div className="flex flex-col gap-2 rounded-[26px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 shadow-sm focus-within:border-[var(--orb-mid)]">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={text}
            onChange={(ev) => setText(ev.target.value)}
            placeholder={
              comprovar ? TEXTOS_COMPROVACIO.placeholder : TEXTOS_COMU.placeholderPregunta
            }
            disabled={busy}
            className="h-10 flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] outline-none disabled:opacity-60"
          />

          <Button type="submit" disabled={!canSend} className="shrink-0 px-4">
            <span>{TEXTOS_COMU.envia}</span>
            <ArrowUp className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-grid)] pt-2">
          <VizSelector value={tipusPreferit} onChange={setTipusPreferit} side={dropdownSide} />
          <NivellsSelector side={dropdownSide} />
          <FontInput value={fontPreferida} onChange={setFontPreferida} side={dropdownSide} />
          <Button
            type="button"
            variant={comprovar ? 'default' : 'outline'}
            size="sm"
            aria-pressed={comprovar}
            title={TEXTOS_COMPROVACIO.botoTooltip}
            onClick={() => setComprovar(!comprovar)}
            className="h-8 gap-1.5 rounded-full text-xs"
          >
            <BadgeCheck className="h-3.5 w-3.5" />
            {TEXTOS_COMPROVACIO.boto}
          </Button>
        </div>
      </div>
    </form>
  );
}
