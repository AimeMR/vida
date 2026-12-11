import { ChevronDown, Database } from 'lucide-react';

import { DropdownMenu, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { useFonts } from '@/state/queries/fonts';
import { TEXTOS_COMU } from '@/theme/textos/comu';

export function FontInput({
  value,
  onChange,
  side = 'top',
}: {
  value: string | null;
  onChange: (next: string | null) => void;
  side?: 'top' | 'bottom';
}) {
  const { data: fonts = [] } = useFonts();
  const activeFont = fonts.find((f) => f.id === value);

  if (fonts.length === 0) return null;

  return (
    <DropdownMenu
      side={side}
      trigger={
        <button
          type="button"
          className="inline-flex h-8 max-w-44 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          title={TEXTOS_COMU.fontSelector.etiqueta}
        >
          <Database className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {activeFont ? activeFont.nom : TEXTOS_COMU.fontSelector.totes}
          </span>
          <ChevronDown className="h-3 w-3 shrink-0 opacity-60" />
        </button>
      }
    >
      {(close) => (
        <div className="max-h-40 overflow-y-auto">
          <DropdownMenuItem
            onClick={() => {
              onChange(null);
              close();
            }}
            className={`py-1.5 ${value === null ? 'bg-[var(--bg-user-bubble)] font-bold' : ''}`}
          >
            {TEXTOS_COMU.fontSelector.totes}
          </DropdownMenuItem>
          {fonts.map((font) => (
            <DropdownMenuItem
              key={font.id}
              onClick={() => {
                onChange(font.id);
                close();
              }}
              className={`py-1.5 ${value === font.id ? 'bg-[var(--bg-user-bubble)] font-bold' : ''}`}
            >
              {font.nom}
            </DropdownMenuItem>
          ))}
        </div>
      )}
    </DropdownMenu>
  );
}
