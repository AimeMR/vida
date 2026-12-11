import { MapPin } from 'lucide-react';

import type { ChartSpec, ModeMapa } from '@/api/types';
import { Badge } from '@/components/ui/badge';
import { Tabs } from '@/components/ui/tabs';
import { useVida } from '@/state/store';
import { formatDecimal, readPaletteTokens } from '@/theme/format';
import { TEXTOS_MAPA } from '@/theme/textos/mapa';

// Esquelet P2 (dueño: Aimé — P11 Mapes).
// En P11 muntarà MapLibre GL JS + topojson-client amb `public/geo/{comarques,municipis}.topo.json`.

export interface MapaCatalunyaProps {
  consultaId: string;
  spec: ChartSpec;
}

export function MapaCatalunya({ consultaId, spec }: MapaCatalunyaProps) {
  const modeMapa = useVida(
    (s) => s.artefactes[consultaId]?.modeMapa ?? spec.opcions?.mode_mapa ?? 'coropleta',
  );
  const setModeMapa = useVida((s) => s.setModeMapa);

  const geo = spec.geo;
  const capes = geo?.capes ?? [];
  const teComparativa = capes.length >= 2;
  const palette = readPaletteTokens();

  const modeOptions: Array<{ value: ModeMapa; label: string }> = [
    { value: 'coropleta', label: TEXTOS_MAPA.modes.coropleta },
    { value: 'extrusio', label: TEXTOS_MAPA.modes.extrusio },
    { value: 'calor', label: TEXTOS_MAPA.modes.calor },
    ...(teComparativa
      ? [{ value: 'comparativa' as const, label: TEXTOS_MAPA.modes.comparativa }]
      : []),
  ];

  const activeMode: ModeMapa =
    modeMapa === 'comparativa' && !teComparativa ? 'coropleta' : modeMapa;

  const layersToShow =
    activeMode === 'comparativa' && teComparativa ? capes.slice(0, 2) : capes.slice(0, 1);

  return (
    <div className="flex flex-col gap-3 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-[var(--text-secondary)]" />
          <span className="text-xs font-semibold text-[var(--text-secondary)]">
            {geo ? TEXTOS_MAPA.nivells[geo.nivell] : TEXTOS_MAPA.nivells.comarca}
          </span>
          <Badge variant="amber">{TEXTOS_MAPA.modes[activeMode]}</Badge>
        </div>

        <Tabs
          value={activeMode}
          onChange={(mode) => setModeMapa(consultaId, mode)}
          options={modeOptions}
        />
      </div>

      <div
        className={`grid gap-3 ${layersToShow.length === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}
      >
        {layersToShow.map((capa) => {
          const entries = Object.entries(capa.valors).filter(
            (entry): entry is [string, number] => typeof entry[1] === 'number',
          );
          const maxVal = Math.max(...entries.map(([, v]) => v), 1);

          return (
            <div
              key={capa.camp_valor}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
            >
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {capa.etiqueta}
                </span>
                {capa.unitat ? (
                  <span className="text-[11px] text-[var(--text-secondary)]">{capa.unitat}</span>
                ) : null}
              </div>

              <div className="flex flex-col gap-2">
                {entries.map(([codi, val]) => {
                  const nom = geo?.etiquetes?.[codi] ?? codi;
                  const ratio = Math.max(0.08, Math.min(1, val / maxVal));
                  const colorIdx = Math.min(
                    palette.choropleth.length - 1,
                    Math.floor(ratio * palette.choropleth.length),
                  );
                  const swatch = palette.choropleth[colorIdx] ?? palette.choropleth[2];

                  return (
                    <div key={codi} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--text-primary)]">
                          {nom}{' '}
                          <span className="text-[10px] text-[var(--text-secondary)]">({codi})</span>
                        </span>
                        <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                          {formatDecimal(val)}
                          {capa.unitat ? ` ${capa.unitat}` : ''}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-sidebar)]">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${ratio * 100}%`, backgroundColor: swatch }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-[var(--text-secondary)]">{TEXTOS_MAPA.geometriaPendent}</p>
    </div>
  );
}
