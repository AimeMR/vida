import { useQueryClient } from '@tanstack/react-query';
import {
  AreaChart,
  BarChart2,
  BarChart3,
  BarChart4,
  Check,
  ChevronDown,
  CircleDot,
  Columns3,
  Flame,
  GitFork,
  Globe2,
  Hash,
  LayoutGrid,
  Loader2,
  Map as MapIcon,
  PieChart,
  RotateCcw,
  ScatterChart,
  SlidersHorizontal,
  Table2,
  TrendingUp,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';

import type { TipusGrafic } from '@/api/types';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu } from '@/components/ui/dropdown-menu';
import { CONVERSES_QUERY_KEY } from '@/state/queries/converses';
import { useVida } from '@/state/store';
import { TEXTOS_COMU } from '@/theme/textos/comu';

interface TipusSimulacioDisparItem {
  tipus: TipusGrafic;
  icon: LucideIcon;
}

const ITEMS_SIMULACIO_DISPAR: readonly TipusSimulacioDisparItem[] = [
  { tipus: 'barres', icon: BarChart2 },
  { tipus: 'barres_agrupades', icon: BarChart3 },
  { tipus: 'linia', icon: TrendingUp },
  { tipus: 'area', icon: AreaChart },
  { tipus: 'pastis', icon: PieChart },
  { tipus: 'dispersio', icon: ScatterChart },
  { tipus: 'bombolla', icon: CircleDot },
  { tipus: 'caixa', icon: SlidersHorizontal },
  { tipus: 'histograma', icon: BarChart4 },
  { tipus: 'piramide', icon: Users },
  { tipus: 'treemap', icon: LayoutGrid },
  { tipus: 'dendrograma', icon: GitFork },
  { tipus: 'marimekko', icon: Columns3 },
  { tipus: 'kpi', icon: Hash },
  { tipus: 'mapa', icon: MapIcon },
  { tipus: 'taula', icon: Table2 },
];

export function MockDisparateSimulator() {
  const [recomptes, setRecomptes] = useState<Partial<Record<TipusGrafic, number>>>({});
  const [ultim, setUltim] = useState<TipusGrafic | null>(null);
  const [ultimMapaPreset, setUltimMapaPreset] = useState<{
    id: string;
    pregunta: string;
  } | null>(null);

  const enviarPregunta = useVida((s) => s.enviarPregunta);
  const consultaEnCurs = useVida((s) => s.consultaEnCurs);
  const queryClient = useQueryClient();

  const busy = Boolean(consultaEnCurs);
  const provatsCount = Object.keys(recomptes).length;

  const simularDispar = (tipus: TipusGrafic, close: () => void, preguntaCustom?: string) => {
    if (busy) return;
    close();
    setUltim(tipus);
    if (!preguntaCustom) {
      setUltimMapaPreset(null);
    }
    setRecomptes((prev) => ({ ...prev, [tipus]: (prev[tipus] ?? 0) + 1 }));

    void enviarPregunta(preguntaCustom ?? TEXTOS_COMU.devtoolDispar.preguntes[tipus], {
      tipusPreferit: tipus,
      mockVariant: 'dispar',
      onConversesInvalidated: () => {
        void queryClient.invalidateQueries({ queryKey: CONVERSES_QUERY_KEY });
      },
    });
  };

  const simularMapaDisparPreset = (presetId: string, pregunta: string, close: () => void) => {
    setUltimMapaPreset({ id: presetId, pregunta });
    simularDispar('mapa', close, pregunta);
  };

  return (
    <DropdownMenu
      align="right"
      side="bottom"
      trigger={
        <button
          type="button"
          disabled={busy}
          title={TEXTOS_COMU.devtoolDispar.botoTooltip}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--peach-text)]/25 bg-[var(--peach-bg)]/85 px-3.5 text-xs font-bold text-[var(--peach-text)] shadow-2xs transition-colors hover:bg-[var(--peach-bg)] disabled:pointer-events-none disabled:opacity-60 cursor-pointer"
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Flame className="h-3.5 w-3.5" />
          )}
          <span>{busy ? TEXTOS_COMU.devtoolDispar.enCurs : TEXTOS_COMU.devtoolDispar.boto}</span>
          <ChevronDown className="h-3 w-3 opacity-70" />
        </button>
      }
    >
      {(close) => (
        <div className="w-[444px] max-w-[calc(100vw-2rem)] p-1.5">
          <div className="mb-2 flex items-start justify-between gap-2 border-b border-[var(--border-grid)] px-2 pb-2.5">
            <div>
              <p className="text-xs font-extrabold text-[var(--text-primary)]">
                {TEXTOS_COMU.devtoolDispar.titol}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-secondary)]">
                {TEXTOS_COMU.devtoolDispar.subtitol}
              </p>
            </div>
            <Badge variant="peach" className="shrink-0">
              {TEXTOS_COMU.devtoolDispar.provats(provatsCount, ITEMS_SIMULACIO_DISPAR.length)}
            </Badge>
          </div>

          {ultim ? (
            <div className="mb-1.5 px-1">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  simularDispar(
                    ultim,
                    close,
                    ultim === 'mapa' ? ultimMapaPreset?.pregunta : undefined,
                  )
                }
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--peach-series)]/40 bg-[var(--peach-bg)]/45 px-2.5 py-1.5 text-xs font-semibold text-[var(--peach-text)] transition-colors hover:bg-[var(--peach-bg)]/75 disabled:pointer-events-none disabled:opacity-50 cursor-pointer"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {TEXTOS_COMU.devtoolDispar.repetirUltim}: {TEXTOS_COMU.tipusGrafic[ultim]}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-[10px] opacity-75">
                  ×{recomptes[ultim] ?? 1}
                </span>
              </button>
            </div>
          ) : null}

          <div className="max-h-[70vh] overflow-y-auto pr-0.5">
            <div className="grid grid-cols-2 gap-1">
              {ITEMS_SIMULACIO_DISPAR.map(({ tipus, icon: Icon }) => {
                const count = recomptes[tipus] ?? 0;
                const esUltim = ultim === tipus;
                return (
                  <button
                    key={tipus}
                    type="button"
                    disabled={busy}
                    title={TEXTOS_COMU.devtoolDispar.preguntes[tipus]}
                    onClick={() => simularDispar(tipus, close)}
                    className={`group flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors cursor-pointer disabled:pointer-events-none disabled:opacity-50 ${
                      esUltim
                        ? 'border-[var(--peach-series)] bg-[var(--peach-bg)]/45'
                        : 'border-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--peach-bg)]/45 text-[var(--peach-text)] group-hover:bg-[var(--peach-bg)]">
                      <Icon className="h-3.5 w-3.5" />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-[var(--text-primary)]">
                        {TEXTOS_COMU.tipusGrafic[tipus]}
                      </span>
                      <span className="block truncate font-mono text-[10px] text-[var(--text-secondary)]">
                        {tipus}
                      </span>
                    </span>

                    {count > 1 ? (
                      <span className="tabular-nums shrink-0 rounded-full bg-[var(--peach-bg)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--peach-text)]">
                        ×{count}
                      </span>
                    ) : count === 1 ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[var(--mint-text)]" />
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 border-t border-[var(--border-grid)] pt-2">
              <p className="mb-1.5 flex items-center gap-1.5 px-2 text-[11px] font-bold text-[var(--text-secondary)]">
                <Globe2 className="h-3.5 w-3.5" />
                {TEXTOS_COMU.devtoolDispar.mapesTitol}
              </p>
              <div className="grid grid-cols-2 gap-1">
                {TEXTOS_COMU.devtoolDispar.mapesPresets.map((preset) => {
                  const actiu = ultimMapaPreset?.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={busy}
                      title={preset.pregunta}
                      onClick={() => simularMapaDisparPreset(preset.id, preset.pregunta, close)}
                      className={`flex flex-col rounded-xl border px-2.5 py-1.5 text-left transition-colors cursor-pointer disabled:pointer-events-none disabled:opacity-50 ${
                        actiu
                          ? 'border-[var(--peach-series)] bg-[var(--peach-bg)]/60'
                          : 'border-[var(--border-subtle)]/70 bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <span className="truncate text-[11px] font-bold text-[var(--text-primary)]">
                        {preset.etiqueta}
                      </span>
                      <span className="truncate text-[10px] text-[var(--text-secondary)]">
                        {preset.detall}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </DropdownMenu>
  );
}
