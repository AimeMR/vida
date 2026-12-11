import { Database, ExternalLink } from 'lucide-react';

import type { Font } from '@/api/types';
import { formatData } from '@/theme/format';
import { TEXTOS_COMU } from '@/theme/textos/comu';

export function FontBadge({ fonts }: { fonts: Font[] }) {
  if (fonts.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-secondary)]">
        <Database className="h-3 w-3" />
        {TEXTOS_COMU.fonts.etiqueta}:
      </span>
      {fonts.map((font) => (
        <a
          key={font.id}
          href={font.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
        >
          <span>{font.nom}</span>
          {font.data_actualitzacio ? (
            <span className="text-[var(--text-secondary)]">
              · {formatData(font.data_actualitzacio)}
            </span>
          ) : null}
          <ExternalLink className="h-3 w-3 text-[var(--text-secondary)]" />
        </a>
      ))}
    </div>
  );
}
