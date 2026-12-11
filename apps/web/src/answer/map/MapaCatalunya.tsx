import type { Map as MapLibreMap } from 'maplibre-gl';
import { MapPin } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import type { CapaGeo, ChartSpec, ModeMapa } from '@/api/types';
import { Badge } from '@/components/ui/badge';
import { Tabs } from '@/components/ui/tabs';
import { useVida } from '@/state/store';
import { formatValor, readPaletteTokens } from '@/theme/format';
import { TEXTOS_MAPA } from '@/theme/textos/mapa';

import { crearEscala, rangsLlegenda } from './escala';
import { carregarTerritoris, type Territoris } from './geometries';
import { MapaCapa } from './MapaCapa';
import { syncMaps } from './syncMaps';

// Mapa de Catalunya (Aimé, P11-2): MapLibre GL JS sobre el TopoJSON local de `public/geo/`.
// Modes: coropleta, extrusió, calor i comparativa (2 capes sincronitzades amb la mateixa escala).

export interface MapaCatalunyaProps {
  consultaId: string;
  spec: ChartSpec;
}

type EstatGeometria =
  { estat: 'carregant' } | { estat: 'ok'; territoris: Territoris } | { estat: 'error' };

function valorsNumerics(capa: CapaGeo): number[] {
  return Object.values(capa.valors).filter((v): v is number => typeof v === 'number');
}

export function MapaCatalunya({ consultaId, spec }: MapaCatalunyaProps) {
  const modeMapa = useVida(
    (s) => s.artefactes[consultaId]?.modeMapa ?? spec.opcions?.mode_mapa ?? 'coropleta',
  );
  const setModeMapa = useVida((s) => s.setModeMapa);
  const palette = useMemo(() => readPaletteTokens(), []);

  const geo = spec.geo;
  const nivell = geo?.nivell ?? 'comarca';
  const capes = useMemo(() => geo?.capes ?? [], [geo]);
  const etiquetes = useMemo(() => geo?.etiquetes ?? {}, [geo]);
  const teComparativa = capes.length >= 2;

  const [geometria, setGeometria] = useState<EstatGeometria>({ estat: 'carregant' });
  const [mapes, setMapes] = useState<[MapLibreMap | null, MapLibreMap | null]>([null, null]);

  useEffect(() => {
    let viu = true;
    setGeometria({ estat: 'carregant' });
    carregarTerritoris(nivell).then(
      (territoris) => viu && setGeometria({ estat: 'ok', territoris }),
      () => viu && setGeometria({ estat: 'error' }),
    );
    return () => {
      viu = false;
    };
  }, [nivell]);

  const activeMode: ModeMapa =
    modeMapa === 'comparativa' && !teComparativa ? 'coropleta' : modeMapa;
  const comparativa = activeMode === 'comparativa';
  const capesVisibles = comparativa ? capes.slice(0, 2) : capes.slice(0, 1);

  const escala = useMemo(
    () => crearEscala(capesVisibles.flatMap(valorsNumerics), palette.choropleth),
    // capesVisibles depèn només de capes i del mode
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [capes, comparativa, palette],
  );

  const [mapaA, mapaB] = mapes;
  useEffect(() => {
    if (!comparativa || !mapaA || !mapaB) return;
    return syncMaps(mapaA, mapaB);
  }, [comparativa, mapaA, mapaB]);

  const campDe = (capa: CapaGeo) =>
    spec.dades.columnes.find((c) => c.camp === capa.camp_valor) ?? null;

  const modeOptions: Array<{ value: ModeMapa; label: string }> = [
    { value: 'coropleta', label: TEXTOS_MAPA.modes.coropleta },
    { value: 'extrusio', label: TEXTOS_MAPA.modes.extrusio },
    { value: 'calor', label: TEXTOS_MAPA.modes.calor },
    ...(teComparativa
      ? [{ value: 'comparativa' as const, label: TEXTOS_MAPA.modes.comparativa }]
      : []),
  ];

  if (!geo || !capes.length) {
    return <p className="text-xs text-[var(--text-secondary)]">{TEXTOS_MAPA.senseGeo}</p>;
  }

  const primeraCapa = capesVisibles[0];
  const campLlegenda = primeraCapa ? campDe(primeraCapa) : null;

  return (
    <div className="flex flex-col gap-3 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-[var(--text-secondary)]" />
          <span className="text-xs font-semibold text-[var(--text-secondary)]">
            {TEXTOS_MAPA.nivells[nivell]}
          </span>
          <Badge variant="amber">{TEXTOS_MAPA.modes[activeMode]}</Badge>
        </div>

        <Tabs
          value={activeMode}
          onChange={(mode) => setModeMapa(consultaId, mode)}
          options={modeOptions}
        />
      </div>

      {geometria.estat === 'carregant' ? (
        <div className="flex h-[360px] items-center justify-center text-xs text-[var(--text-secondary)]">
          {TEXTOS_MAPA.carregant}
        </div>
      ) : null}

      {geometria.estat === 'ok' && escala ? (
        <div className={`grid gap-3 ${comparativa ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
          {capesVisibles.map((capa, i) => (
            <div key={capa.camp_valor} className="flex flex-col gap-1.5">
              {comparativa ? (
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {capa.etiqueta}
                </span>
              ) : null}
              <MapaCapa
                territoris={geometria.territoris}
                capa={capa}
                camp={campDe(capa)}
                etiquetes={etiquetes}
                mode={comparativa ? 'coropleta' : activeMode}
                escala={escala}
                palette={palette}
                height={comparativa ? 320 : 380}
                onMapa={(map) => setMapes((prev) => (i === 0 ? [map, prev[1]] : [prev[0], map]))}
              />
            </div>
          ))}
        </div>
      ) : null}

      {geometria.estat === 'error' ? (
        <div className="flex flex-col gap-1">
          <p className="text-[11px] text-[var(--text-secondary)]">{TEXTOS_MAPA.errorGeometria}</p>
          {primeraCapa
            ? Object.entries(primeraCapa.valors).map(([codi, valor]) => (
                <div key={codi} className="flex justify-between text-xs">
                  <span>{etiquetes[codi] ?? codi}</span>
                  <span className="tabular-nums">{formatValor(valor, campLlegenda)}</span>
                </div>
              ))
            : null}
        </div>
      ) : null}

      {geometria.estat === 'ok' && escala ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-secondary)]">
          {activeMode !== 'calor'
            ? rangsLlegenda(escala).map((r) => (
                <span key={r.color} className="flex items-center gap-1">
                  <span
                    className="inline-block h-2.5 w-4 rounded-sm border border-[var(--border-subtle)]"
                    style={{ backgroundColor: r.color }}
                  />
                  {formatValor(r.des, campLlegenda)} – {formatValor(r.fins, campLlegenda)}
                </span>
              ))
            : null}
          <span className="flex items-center gap-1">
            <span
              className="inline-block h-2.5 w-4 rounded-sm border border-[var(--border-subtle)]"
              style={{ backgroundColor: palette.borderGrid }}
            />
            {TEXTOS_MAPA.senseValor}
          </span>
          <span className="ml-auto">{TEXTOS_MAPA.font}</span>
        </div>
      ) : null}
    </div>
  );
}
