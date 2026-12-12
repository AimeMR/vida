import { Compass, Layers, MapPin } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { CapaGeo, ChartSpec, Geo, ModeMapa } from '@/api/types';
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
  RAMPA_RELLEU_3D,
  rangsLlegenda,
  TERRA_CALOR,
  TERRA_SENSE_DADA,
  TERRA_SENSE_DADA_FOSC,
} from './escala';
import {
  type AmbitMapa,
  type CapaGeografica,
  carregarCapaGeografica,
  detectarTerritori,
  type EnquadramentEspanya,
  limitsPerAmbit,
  type Nivell,
  resoldreCapaGeografica,
  type Territoris,
} from './geometries';
import { type CameraCommand, MapaCapa } from './MapaCapa';

// Mapa territorial (Aimé, P11): MapLibre GL JS 100 % vectorial sobre TopoJSON locals de `public/geo/`.
// Àmbit dual (Catalunya i Espanya completa amb CC. AA., províncies, comarques, municipis i Canàries
// aproximades per convenció cartogràfica) i 4 modes: normal (coropleta), relleu 3D (extrusió amb
// degradat continu), calor (groc→vermell amb llegenda) i comparativa (2 capes independents).
// Només s'ofereixen els nivells i l'àmbit que porten dades (A18): el nivell de `geo` i, si el backend
// l'ha calculat, `geo.alternatiu`; l'àmbit és el que detecta `detectarTerritori`, sense selector.
// Si la resposta porta `per_nivell` (D62), el nivell el canvien les pestanyes de la card i el mapa
// només pinta el de `geo`.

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

const NIVELLS_ORDRE: readonly Nivell[] = ['ccaa', 'provincia', 'comarca', 'municipi'];

type GeoNivell = NonNullable<Geo['alternatiu']>;

const GRADIENT_CALOR_CSS = `linear-gradient(to right, ${RAMPA_MAPA_CALOR.join(', ')})`;
const GRADIENT_RELLEU_CSS = `linear-gradient(to right, ${RAMPA_RELLEU_3D.join(', ')})`;

function valorsNumerics(capa: CapaGeo): number[] {
  return Object.values(capa.valors).filter((v): v is number => typeof v === 'number');
}

function ambitDeCapa(capa: CapaGeografica): AmbitMapa {
  return capa.startsWith('espanya_') ? 'espanya' : 'catalunya';
}

export function MapaCatalunya({ consultaId, spec, height }: MapaCatalunyaProps) {
  const modeMapa = useVida(
    (s) => s.artefactes[consultaId]?.modeMapa ?? spec.opcions?.mode_mapa ?? 'coropleta',
  );
  const setModeMapa = useVida((s) => s.setModeMapa);
  const tema = useVida((s) => s.tema);
  const esFosc = tema === 'dark';
  const palette = useMemo(() => {
    void tema;
    return readPaletteTokens();
  }, [tema]);

  const geoBase = spec.geo;
  // Amb `visualitzacio.per_nivell` (D62) el nivell el trien les pestanyes de la card
  // (`nivellActiu` només té valor llavors): el mapa no duplica el selector ni fa servir
  // `geo.alternatiu`.
  const ambPestanyesNivell = useVida((s) => s.artefactes[consultaId]?.nivellActiu != null);
  // Nivells amb dades: el de `geo` i el de `geo.alternatiu`, si porta algun valor.
  const nivellsAmbDades = useMemo(() => {
    const perNivell = new Map<Nivell, GeoNivell>();
    if (!geoBase) return perNivell;
    perNivell.set(geoBase.nivell, geoBase);
    const alternatiu = geoBase.alternatiu;
    if (
      !ambPestanyesNivell &&
      alternatiu &&
      alternatiu.nivell !== geoBase.nivell &&
      alternatiu.capes.some((capa) => valorsNumerics(capa).length > 0)
    ) {
      perNivell.set(alternatiu.nivell, alternatiu);
    }
    return perNivell;
  }, [geoBase, ambPestanyesNivell]);

  const [nivellManual, setNivellManual] = useState<Nivell | null>(null);
  const [enquadrament, setEnquadrament] = useState<EnquadramentEspanya>('estat');
  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);
  const seqRef = useRef(0);

  const nivell: Nivell =
    nivellManual && nivellsAmbDades.has(nivellManual)
      ? nivellManual
      : (geoBase?.nivell ?? 'comarca');
  const geo = nivellsAmbDades.get(nivell);
  const capes = useMemo(() => geo?.capes ?? [], [geo]);
  const etiquetes = useMemo(() => geo?.etiquetes ?? {}, [geo]);
  const teComparativa = capes.length >= 2;
  const nivellsDisponibles = NIVELLS_ORDRE.filter((n) => nivellsAmbDades.has(n));

  const deteccio = useMemo(() => detectarTerritori(geoBase), [geoBase]);

  // Reinicia els selectors manuals quan canvia la consulta o el spec geogràfic.
  useEffect(() => {
    setNivellManual(null);
    setEnquadrament('estat');
  }, [consultaId, spec.id, geoBase]);

  const ambitActiu: AmbitMapa = deteccio.ambit;
  const capaGeografica: CapaGeografica = useMemo(
    () => resoldreCapaGeografica(deteccio.ambit, nivell, deteccio.agregatEspanya),
    [deteccio.agregatEspanya, deteccio.ambit, nivell],
  );
  const capaDeNivell = (n: Nivell): CapaGeografica =>
    resoldreCapaGeografica(deteccio.ambit, n, deteccio.agregatEspanya);

  const [geometria, setGeometria] = useState<EstatGeometria>({
    carregant: true,
    error: false,
    capaCarregada: null,
    territoris: null,
  });

  const capaEfectiva = geometria.capaCarregada ?? capaGeografica;
  const ambitEfectiu: AmbitMapa = ambitDeCapa(capaEfectiva);

  // Evita encreuaments falsos entre codis de 2 dígits d'àmbits o nivells diferents
  // (p. ex. comarca catalana 13 = Barcelonès vs província 13 = Ciudad Real, o províncies vs CC. AA.).
  const evitarEncreuamentComarca =
    (deteccio.esComarcaCatalanaExplicita &&
      (capaEfectiva === 'espanya_provincies' || capaEfectiva === 'espanya_ccaa')) ||
    (deteccio.ambit === 'espanya' &&
      nivell !== 'municipi' &&
      (deteccio.agregatEspanya === 'provincies' || deteccio.agregatEspanya === 'ccaa') &&
      capaEfectiva === 'catalunya_comarques') ||
    (deteccio.ambit === 'espanya' &&
      nivell !== 'municipi' &&
      deteccio.agregatEspanya === 'ccaa' &&
      capaEfectiva === 'espanya_provincies') ||
    (deteccio.ambit === 'espanya' &&
      nivell !== 'municipi' &&
      deteccio.agregatEspanya === 'provincies' &&
      capaEfectiva === 'espanya_ccaa');

  // Permet projectar les 43 comarques catalanes (01..43) al seu lloc dins `espanya_comarques`.
  const permetreComarcaCatalanaEnEspanya =
    deteccio.esComarcaCatalanaExplicita && capaEfectiva === 'espanya_comarques';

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

  // En entrar o sortir de Comparativa canvia l'amplada del contenidor (2 cols ↔ 1 col):
  // reenquadrem suaument un cop actualitzat el layout perquè el mapa quedi centrat.
  const prevComparativaRef = useRef<boolean>(comparativa);
  useEffect(() => {
    if (prevComparativaRef.current === comparativa) return;
    prevComparativaRef.current = comparativa;
    const raf = requestAnimationFrame(() => {
      emetreCamera(ambitActiu, ambitActiu === 'espanya' ? enquadrament : 'estat', true);
    });
    return () => cancelAnimationFrame(raf);
  }, [ambitActiu, comparativa, emetreCamera, enquadrament]);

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

  const seleccionarNivell = (nouNivell: Nivell) => {
    if (nouNivell === nivell) return;
    setNivellManual(nouNivell);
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
  const valorMitja =
    escala && escala.talls.length > 0
      ? escala.talls[Math.floor(escala.talls.length / 2)]
      : escala
        ? (escala.min + escala.max) / 2
        : null;
  const mostrarNivells = nivellsDisponibles.length > 1;
  const mostrarEnquadraments = ambitActiu === 'espanya';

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

      {/* Nivell territorial (només els que porten dades) i accessos ràpids d'Espanya */}
      {mostrarNivells || mostrarEnquadraments ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {mostrarNivells ? (
            <div
              role="group"
              aria-label={TEXTOS_MAPA.controls.nivellAria}
              className="inline-flex flex-wrap items-center gap-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-0.5"
            >
              <Layers className="ml-2 mr-1 h-3.5 w-3.5 text-[var(--text-secondary)]" />
              {nivellsDisponibles.map((opcioNivell) => {
                const actiu = opcioNivell === nivell;
                return (
                  <button
                    key={opcioNivell}
                    type="button"
                    onClick={() => seleccionarNivell(opcioNivell)}
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer',
                      actiu
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    {TEXTOS_MAPA.nivellsCurts[capaDeNivell(opcioNivell)]}
                  </button>
                );
              })}
            </div>
          ) : (
            <span />
          )}

          {mostrarEnquadraments ? (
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
      ) : null}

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
                  permetreComarcaCatalanaEnEspanya={permetreComarcaCatalanaEnEspanya}
                  mode={comparativa ? 'coropleta' : activeMode}
                  escala={escala}
                  palette={palette}
                  esFosc={esFosc}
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
          {activeMode === 'calor' || activeMode === 'extrusio' ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[var(--text-primary)]">
                {activeMode === 'calor' ? TEXTOS_MAPA.llegendaCalor : TEXTOS_MAPA.llegendaRelleu}:
              </span>
              <span className="tabular-nums">{formatValor(escala.min, campLlegenda)}</span>
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-40 rounded-full border border-[var(--border-subtle)]"
                style={{
                  background: activeMode === 'calor' ? GRADIENT_CALOR_CSS : GRADIENT_RELLEU_CSS,
                }}
              />
              {valorMitja !== null && escala.max > escala.min ? (
                <span className="sr-only">{formatValor(valorMitja, campLlegenda)}</span>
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
                backgroundColor:
                  activeMode === 'calor'
                    ? TERRA_CALOR
                    : esFosc
                      ? TERRA_SENSE_DADA_FOSC
                      : TERRA_SENSE_DADA,
              }}
            />
            {TEXTOS_MAPA.senseValor}
          </span>
          <span className="ml-auto flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {ambitActiu === 'espanya' ? (
              <span className="italic opacity-90">{TEXTOS_MAPA.notaCanaries}</span>
            ) : null}
            <span>{TEXTOS_MAPA.fonts[ambitActiu]}</span>
          </span>
        </div>
      ) : null}
    </div>
  );
}
