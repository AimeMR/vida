import { ChevronDown, Layers } from 'lucide-react';

import { DropdownMenu, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { useVida } from '@/state/store';
import { TEXTOS_COMU } from '@/theme/textos/comu';

export function NivellsSelector({ side = 'top' }: { side?: 'top' | 'bottom' }) {
  const preguntarNivells = useVida((s) => s.preguntarNivells);
  const setPreguntarNivells = useVida((s) => s.setPreguntarNivells);
  const textos = TEXTOS_COMU.nivellsSelector;

  return (
    <DropdownMenu
      side={side}
      trigger={
        <button
          type="button"
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          title={textos.tooltip}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>
            {textos.etiqueta}: {preguntarNivells ? textos.pregunta : textos.nomesDemanat}
          </span>
          <ChevronDown className="h-3 w-3 opacity-60" />
        </button>
      }
    >
      {(close) => (
        <div className="flex flex-col">
          <DropdownMenuItem
            onClick={() => {
              setPreguntarNivells(true);
              close();
            }}
            className={`py-1.5 ${preguntarNivells ? 'bg-[var(--bg-user-bubble)] font-bold' : ''}`}
          >
            {textos.pregunta}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              setPreguntarNivells(false);
              close();
            }}
            className={`py-1.5 ${!preguntarNivells ? 'bg-[var(--bg-user-bubble)] font-bold' : ''}`}
          >
            {textos.nomesDemanat}
          </DropdownMenuItem>
        </div>
      )}
    </DropdownMenu>
  );
}
