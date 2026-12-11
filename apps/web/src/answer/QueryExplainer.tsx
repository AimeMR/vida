import hljs from 'highlight.js/lib/core';
import sql from 'highlight.js/lib/languages/sql';
import { Check, ChevronDown, ChevronUp, Code2, Copy, MessageSquareText } from 'lucide-react';
import { useMemo, useState } from 'react';

import type { ConsultaExplicada } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/tabs';
import { TEXTOS_COMU } from '@/theme/textos/comu';

hljs.registerLanguage('sql', sql);

export function QueryExplainer({ consulta }: { consulta: ConsultaExplicada }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'paraules' | 'sql'>('paraules');
  const [copied, setCopied] = useState(false);

  const highlightedSql = useMemo(() => {
    try {
      return hljs.highlight(consulta.sql, { language: 'sql' }).value;
    } catch {
      return consulta.sql;
    }
  }, [consulta.sql]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(consulta.sql);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Portapapers no disponible
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
      >
        <span className="inline-flex items-center gap-2">
          <Code2 className="h-3.5 w-3.5" />
          {TEXTOS_COMU.explainer.titol}
        </span>
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>

      {open ? (
        <div className="border-t border-[var(--border-subtle)] px-4 py-3">
          <div className="mb-3 flex items-center justify-between gap-2">
            <Tabs
              value={tab}
              onChange={setTab}
              options={[
                {
                  value: 'paraules',
                  label: TEXTOS_COMU.explainer.enParaules,
                  icon: <MessageSquareText className="h-3.5 w-3.5" />,
                },
                {
                  value: 'sql',
                  label: TEXTOS_COMU.explainer.sql,
                  icon: <Code2 className="h-3.5 w-3.5" />,
                },
              ]}
            />

            {tab === 'sql' ? (
              <Button variant="ghost" size="sm" onClick={() => void handleCopy()}>
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? TEXTOS_COMU.explainer.copiat : TEXTOS_COMU.explainer.copiarSql}
              </Button>
            ) : null}
          </div>

          {tab === 'paraules' ? (
            <p className="select-text text-sm leading-relaxed text-[var(--text-primary)]">
              {consulta.explicacio}
            </p>
          ) : (
            <pre className="vida-sql-code select-text overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
              <code dangerouslySetInnerHTML={{ __html: highlightedSql }} />
            </pre>
          )}
        </div>
      ) : null}
    </div>
  );
}
