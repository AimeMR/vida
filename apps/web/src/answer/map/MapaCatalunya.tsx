import { Compass, Globe2, MapPin } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { CapaGeo, ChartSpec, ModeMapa } from '@/api/types';
import { Badge } from '@/components/ui/badge';
import { Tabs } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { useVida } from '@/state/store';
import { formatValor, readPaletteTokens } from '@/theme/format';
import { TEXTOS_MAPA } from '@/theme/textos/mapa';

import {
  crearEscala,
  PALETA_MAPA_NORMAL,
  RAMPA_MAPA_CALOR,
  rangsLlegenda,
  TERRA_CALOR,
  TERRA_SENSE_DADA,
} from './escala';
import {
  type AmbitMapa,
  type CapaGeografica,
  carregarCapaGeografica,
  detectarTerritori,
  type EnquadramentEspanya,
  limitsPerAmbit,
  resoldreCapaGeografica,
  type Territoris,
} from './geometries';
import { type CameraCommand, MapaCapa } from './MapaCapa';

// Mapa territorial (Aimé, P11): MapLibre GL JS 100 % vectorial sobre TopoJSON locals de `public/geo/`.
// Àmbit dual (Catalunya i Espanya completa amb illes, Ceuta i Melilla) i 4 modes:
// normal (coropleta), relleu 3D (extrusió amb ombres), calor (groc→vermell amb llegenda) i
// comparativa (2 capes amb zoom i navegació independents).

export interface MapaCatalunyaProps {
  consultaId: string;
  spec: ChartSpec;
  height?: number;
}

interface EstatGeometria {
  carregant: boolean;
  error: boolean;
  capaCarregada: CapaGeografica | null;
  territoris: Territoris | null;
}

const ENQUADRAMENTS_ORDRE: readonly EnquadramentEspanya[] = [
  'estat',
  'peninsula',
  'canaries',
  'ceuta_melilla',
];

const AMBITS_ORDRE: readonly AmbitMapa[] = ['catalunya', 'espanya'];

const GRADIENT_CALOR_CSS = `linear-gradient(to right, ${RAMPA_MAPA_CALOR.join(', ')})`;

function valorsNumerics(capa: CapaGeo): number[] {
  return Object.values(capa.valors).filter((v): v is number => typeof v === 'number');
}

export function MapaCatalunya({ consultaId, spec, height }: MapaCatalunyaProps) {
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

  const deteccio = useMemo(() => detectarTerritori(geo), [geo]);
  const [ambitManual, setAmbitManual] = useState<AmbitMapa | null>(null);
  const [enquadrament, setEnquadrament] = useState<EnquadramentEspanya>('estat');
  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);
  const seqRef = useRef(0);

  // Reinicia el selector manual quan canvia la consulta o el spec geogràfic.
  useEffect(() => {
    setAmbitManual(null);
    setEnquadrament('estat');
  }, [consultaId, spec.id, geo]);

  const ambitActiu: AmbitMapa = ambitManual ?? deteccio.ambit;
  const capaGeografica = resoldreCapaGeografica(ambitActiu, nivell, deteccio.agregatEspanya);

  const [geometria, setGeometria] = useState<EstatGeometria>({
    carregant: true,
    error: false,
    capaCarregada: null,
    territoris: null,
  });

  const capaEfectiva = geometria.capaCarregada ?? capaGeografica;
  const ambitEfectiu: AmbitMapa = capaEfectiva.startsWith('espanya_') ? 'espanya' : 'catalunya';

  // Si les dades són explícitament comarques catalanes (codi_comarca 01..43) i l'usuari commuta
  // manualment a Espanya per inspeccionar el mapa estatal, evitem pintar províncies amb codis
  // coincidents però territoris diferents (p. ex. 13 = Barcelonès vs Ciudad Real).
  const evitarEncreuamentComarca =
    ambitEfectiu === 'espanya' &&
    deteccio.ambit === 'catalunya' &&
    nivell === 'comarca' &&
    deteccio.esComarcaCatalanaExplicita;

  const emetreCamera = useCallback(
    (ambitDesti: AmbitMapa, enquadramentDesti: EnquadramentEspanya = 'estat', animate = true) => {
      seqRef.current += 1;
      setCameraCommand({
        seq: seqRef.current,
        bounds: limitsPerAmbit(ambitDesti, enquadramentDesti),
        animate,
      });
    },
    [],
  );

  // Carrega sota demanda la capa TopoJSON activa sense desmuntar la instància MapLibre existent.
  useEffect(() => {
    let viu = true;
    setGeometria((prev) => ({
      ...prev,
      carregant: true,
      error: false,
    }));

    carregarCapaGeografica(capaGeografica).then(
      (territoris) => {
        if (!viu) return;
        setGeometria({
          carregant: false,
          error: false,
          capaCarregada: capaGeografica,
          territoris,
        });
      },
      () => {
        if (!viu) return;
        setGeometria((prev) => ({
          ...prev,
          carregant: false,
          error: true,
        }));
      },
    );

    return () => {
      viu = false;
    };
  }, [capaGeografica]);

  // En canviar l'àmbit (automàtic o manual), reenquadra la càmera un cop carregada la capa destí.
  const ultimAmbitEnquadratRef = useRef<AmbitMapa | null>(null);
  useEffect(() => {
    if (!geometria.territoris || geometria.capaCarregada !== capaGeografica) return;
    if (ultimAmbitEnquadratRef.current === null) {
      ultimAmbitEnquadratRef.current = ambitActiu;
      return;
    }
    if (ultimAmbitEnquadratRef.current !== ambitActiu) {
      ultimAmbitEnquadratRef.current = ambitActiu;
      setEnquadrament('estat');
      emetreCamera(ambitActiu, 'estat', true);
    }
  }, [ambitActiu, capaGeografica, emetreCamera, geometria.capaCarregada, geometria.territoris]);

  const activeMode: ModeMapa =
    modeMapa === 'comparativa' && !teComparativa ? 'coropleta' : modeMapa;
  const comparativa = activeMode === 'comparativa';
  const capesVisibles = comparativa ? capes.slice(0, 2) : capes.slice(0, 1);

  const escala = useMemo(
    () => crearEscala(capesVisibles.flatMap(valorsNumerics), PALETA_MAPA_NORMAL),
    // capesVisibles depèn només de capes i del mode comparativa
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [capes, comparativa],
  );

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

  const seleccionarAmbit = (nouAmbit: AmbitMapa) => {
    if (nouAmbit === ambitActiu) return;
    setAmbitManual(nouAmbit);
    setEnquadrament('estat');
  };

  const seleccionarEnquadrament = (nouEnquadrament: EnquadramentEspanya) => {
    setEnquadrament(nouEnquadrament);
    emetreCamera('espanya', nouEnquadrament, true);
  };

  const enReenquadrar = useCallback(() => {
    setEnquadrament('estat');
  }, []);

  if (!geo || !capes.length) {
    return <p className="text-xs text-[var(--text-secondary)]">{TEXTOS_MAPA.senseGeo}</p>;
  }

  const primeraCapa = capesVisibles[0];
  const campLlegenda = primeraCapa ? campDe(primeraCapa) : null;
  const alcadaMapa = height ? Math.max(comparativa ? 280 : 320, height) : comparativa ? 320 : 390;
  const valorMitjaCalor =
    escala && escala.talls.length > 0
      ? escala.talls[Math.floor(escala.talls.length / 2)]
      : escala
        ? (escala.min + escala.max) / 2
        : null;

  return (
    <div className="flex flex-col gap-3 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <MapPin className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
          <span className="text-xs font-semibold text-[var(--text-secondary)]">
            {TEXTOS_MAPA.capes[capaGeografica]}
          </span>
          <Badge variant="amber">{TEXTOS_MAPA.modes[activeMode]}</Badge>
        </div>

        <Tabs
          value={activeMode}
          onChange={(mode) => setModeMapa(consultaId, mode)}
          options={modeOptions}
        />
      </div>

      {/* Selector discret d'àmbit (Catalunya / Espanya) i accessos ràpids de càmera d'Espanya */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label={TEXTOS_MAPA.controls.ambitAria}
          className="inline-flex items-center gap-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-0.5"
        >
          <Globe2 className="ml-2 mr-1 h-3.5 w-3.5 text-[var(--text-secondary)]" />
          {AMBITS_ORDRE.map((opcioAmbit) => {
            const actiu = opcioAmbit === ambitActiu;
            return (
              <button
                key={opcioAmbit}
                type="button"
                onClick={() => seleccionarAmbit(opcioAmbit)}
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer',
                  actiu
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                )}
              >
                {TEXTOS_MAPA.ambits[opcioAmbit]}
              </button>
            );
          })}
        </div>

        {ambitActiu === 'espanya' ? (
          <div
            role="group"
            aria-label={TEXTOS_MAPA.controls.enquadramentAria}
            className="flex flex-wrap items-center gap-1"
          >
            <Compass className="mr-0.5 h-3.5 w-3.5 text-[var(--text-secondary)]" />
            {ENQUADRAMENTS_ORDRE.map((preset) => {
              const actiu = preset === enquadrament;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => seleccionarEnquadrament(preset)}
                  className={cn(
                    'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer',
                    actiu
                      ? 'border-[var(--sky-series)]/40 bg-[var(--sky-bg)] text-[var(--sky-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
                  )}
                >
                  {TEXTOS_MAPA.enquadraments[preset]}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {evitarEncreuamentComarca ? (
        <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3 py-1.5 text-[11px] text-[var(--text-secondary)]">
          {TEXTOS_MAPA.senseDadesAmbit}
        </p>
      ) : null}

      {!geometria.territoris && geometria.carregant ? (
        <div
          style={{ height: alcadaMapa }}
          className="flex items-center justify-center rounded-xl border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]"
        >
          {TEXTOS_MAPA.carregant}
        </div>
      ) : null}

      {geometria.territoris && !geometria.error && escala ? (
        <div className="relative">
          <div
            className={`grid gap-3 ${comparativa ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}
          >
            {capesVisibles.map((capa) => (
              <div key={capa.camp_valor} className="flex flex-col gap-1.5">
                {comparativa ? (
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    {capa.etiqueta}
                  </span>
                ) : null}
                <MapaCapa
                  territoris={geometria.territoris!}
                  capaGeografica={capaEfectiva}
                  ambit={ambitEfectiu}
                  capa={capa}
                  camp={campDe(capa)}
                  etiquetes={etiquetes}
                  evitarEncreuamentComarca={evitarEncreuamentComarca}
                  mode={comparativa ? 'coropleta' : activeMode}
                  escala={escala}
                  palette={palette}
                  height={alcadaMapa}
                  cameraCommand={cameraCommand}
                  onReenquadra={enReenquadrar}
                />
              </div>
            ))}
          </div>

          {geometria.carregant ? (
            <div className="pointer-events-none absolute top-3 left-3 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-3 py-1 text-[11px] font-semibold text-[var(--text-secondary)] shadow-xs">
              {TEXTOS_MAPA.carregant}
            </div>
          ) : null}
        </div>
      ) : null}

      {geometria.error ? (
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

      {geometria.territoris && !geometria.error && escala ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-[var(--text-secondary)]">
          {activeMode === 'calor' ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[var(--text-primary)]">
                {TEXTOS_MAPA.llegendaCalor}:
              </span>
              <span className="tabular-nums">{formatValor(escala.min, campLlegenda)}</span>
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-36 rounded-full border border-[var(--border-subtle)]"
                style={{ background: GRADIENT_CALOR_CSS }}
              />
              {valorMitjaCalor !== null && escala.max > escala.min ? (
                <span className="sr-only">{formatValor(valorMitjaCalor, campLlegenda)}</span>
              ) : null}
              <span className="tabular-nums">{formatValor(escala.max, campLlegenda)}</span>
            </div>
          ) : (
            rangsLlegenda(escala).map((r) => (
              <span key={r.color} className="flex items-center gap-1">
                <span
                  className="inline-block h-2.5 w-4 rounded-sm border border-[var(--border-subtle)]"
                  style={{ backgroundColor: r.color }}
                />
                {formatValor(r.des, campLlegenda)} – {formatValor(r.fins, campLlegenda)}
              </span>
            ))
          )}
          <span className="flex items-center gap-1">
            <span
              className="inline-block h-2.5 w-4 rounded-sm border border-[var(--border-subtle)]"
              style={{
                backgroundColor: activeMode === 'calor' ? TERRA_CALOR : TERRA_SENSE_DADA,
              }}
            />
            {TEXTOS_MAPA.senseValor}
          </span>
          <span className="ml-auto">{TEXTOS_MAPA.fonts[ambitActiu]}</span>
        </div>
      ) : null}
    </div>
  );
}
