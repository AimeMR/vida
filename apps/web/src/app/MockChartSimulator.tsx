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
  FlaskConical,
  GitFork,
  Globe2,
  Hash,
  LayoutGrid,
  Loader2,
  Map as MapIcon,
  PieChart,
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

interface TipusSimulacioItem {
  tipus: TipusGrafic;
  icon: LucideIcon;
}

const ITEMS_SIMULACIO: readonly TipusSimulacioItem[] = [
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

export function MockChartSimulator() {
  const [provats, setProvats] = useState<TipusGrafic[]>([]);
  const [ultim, setUltim] = useState<TipusGrafic | null>(null);
  const [ultimMapaId, setUltimMapaId] = useState<string | null>(null);

  const enviarPregunta = useVida((s) => s.enviarPregunta);
  const consultaEnCurs = useVida((s) => s.consultaEnCurs);
  const queryClient = useQueryClient();

  const busy = Boolean(consultaEnCurs);

  const simularGrafic = (tipus: TipusGrafic, close: () => void) => {
    if (busy) return;
    close();
    setUltim(tipus);
    setUltimMapaId(tipus === 'mapa' ? 'cat_comarques' : null);
    setProvats((prev) => (prev.includes(tipus) ? prev : [...prev, tipus]));

    void enviarPregunta(TEXTOS_COMU.devtool.preguntes[tipus], {
      tipusPreferit: tipus,
      onConversesInvalidated: () => {
        void queryClient.invalidateQueries({ queryKey: CONVERSES_QUERY_KEY });
      },
    });
  };

  const simularMapaPreset = (presetId: string, pregunta: string, close: () => void) => {
    if (busy) return;
    close();
    setUltim('mapa');
    setUltimMapaId(presetId);
    setProvats((prev) => (prev.includes('mapa') ? prev : [...prev, 'mapa']));

    void enviarPregunta(pregunta, {
      tipusPreferit: 'mapa',
      onConversesInvalidated: () => {
        void queryClient.invalidateQueries({ queryKey: CONVERSES_QUERY_KEY });
      },
    });
  };

  return (
    <DropdownMenu
      align="right"
      side="bottom"
      trigger={
        <button
          type="button"
          disabled={busy}
          title={TEXTOS_COMU.devtool.botoTooltip}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--amber-text)]/25 bg-[var(--amber-bg)]/85 px-3.5 text-xs font-bold text-[var(--amber-text)] shadow-2xs transition-colors hover:bg-[var(--amber-bg)] disabled:pointer-events-none disabled:opacity-60 cursor-pointer"
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <FlaskConical className="h-3.5 w-3.5" />
          )}
          <span>{busy ? TEXTOS_COMU.devtool.enCurs : TEXTOS_COMU.devtool.boto}</span>
          <ChevronDown className="h-3 w-3 opacity-70" />
        </button>
      }
    >
      {(close) => (
        <div className="w-[436px] max-w-[calc(100vw-2rem)] p-1.5">
          <div className="mb-2 flex items-start justify-between gap-2 border-b border-[var(--border-grid)] px-2 pb-2.5">
            <div>
              <p className="text-xs font-extrabold text-[var(--text-primary)]">
                {TEXTOS_COMU.devtool.titol}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-secondary)]">
                {TEXTOS_COMU.devtool.subtitol}
              </p>
            </div>
            <Badge variant="amber" className="shrink-0">
              {TEXTOS_COMU.devtool.provats(provats.length, ITEMS_SIMULACIO.length)}
            </Badge>
          </div>

          <div className="max-h-[70vh] overflow-y-auto pr-0.5">
            <div className="grid grid-cols-2 gap-1">
              {ITEMS_SIMULACIO.map(({ tipus, icon: Icon }) => {
                const jaProvat = provats.includes(tipus);
                const esUltim = ultim === tipus;
                return (
                  <button
                    key={tipus}
                    type="button"
                    disabled={busy}
                    title={TEXTOS_COMU.devtool.preguntes[tipus]}
                    onClick={() => simularGrafic(tipus, close)}
                    className={`group flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors cursor-pointer disabled:pointer-events-none disabled:opacity-50 ${
                      esUltim
                        ? 'border-[var(--orb-mid)] bg-[var(--amber-bg)]/45'
                        : 'border-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-sidebar)] text-[var(--text-secondary)] group-hover:bg-[var(--bg-surface)] group-hover:text-[var(--text-primary)]">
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

                    {jaProvat ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[var(--mint-text)]" />
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 border-t border-[var(--border-grid)] pt-2">
              <p className="mb-1.5 flex items-center gap-1.5 px-2 text-[11px] font-bold text-[var(--text-secondary)]">
                <Globe2 className="h-3.5 w-3.5" />
                {TEXTOS_COMU.devtool.mapesTitol}
              </p>
              <div className="grid grid-cols-2 gap-1">
                {TEXTOS_COMU.devtool.mapesPresets.map((preset) => {
                  const actiu = ultimMapaId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={busy}
                      title={preset.pregunta}
                      onClick={() => simularMapaPreset(preset.id, preset.pregunta, close)}
                      className={`flex flex-col rounded-xl border px-2.5 py-1.5 text-left transition-colors cursor-pointer disabled:pointer-events-none disabled:opacity-50 ${
                        actiu
                          ? 'border-[var(--sky-series)]/50 bg-[var(--sky-bg)]/60'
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
