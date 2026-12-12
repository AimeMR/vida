import { Compass, Layers, MapPin } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { CapaGeo, ChartSpec, Geo, ModeMapa } from '@/api/types';
import { cn } from '@/lib/utils';
import { useVida } from '@/state/store';
import { formatValor, readPaletteTokens } from '@/theme/format';
import { TEXTOS_MAPA } from '@/theme/textos/mapa';

import {
  crearEscala,
  FONS_MAPA,
  PALETA_MAPA_NORMAL,
  RAMPA_RELLEU_3D,
  rangsLlegenda,
  TERRA_SENSE_DADA,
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

// Panell de vidre fosc per a tot el que sura sobre el mapa.
const VIDRE =
  'rounded-xl border border-white/10 bg-[#0b0f17]/60 text-[#f5f1e8] shadow-[0_6px_20px_rgba(0,0,0,0.35)] backdrop-blur-md';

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
  const palette = useMemo(() => readPaletteTokens(), []);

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
    (modeMapa === 'comparativa' && !teComparativa) || modeMapa === 'calor' ? 'coropleta' : modeMapa; // sense calor (E14)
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
  const alcadaMapa = height ? Math.max(comparativa ? 360 : 460, height) : comparativa ? 420 : 540;
  const valorMitja =
    escala && escala.talls.length > 0
      ? escala.talls[Math.floor(escala.talls.length / 2)]
      : escala
        ? (escala.min + escala.max) / 2
        : null;
  const mostrarNivells = nivellsDisponibles.length > 1;
  const mostrarEnquadraments = ambitActiu === 'espanya';

  const llegendaGradient = false; // relleu topogràfic: altiplans per classes, com el Normal
  const titolMapa = primeraCapa
    ? `${primeraCapa.etiqueta}${primeraCapa.unitat ? ` (${primeraCapa.unitat})` : ''}`
    : '';

  // Escena «nit» (E14): el mapa ocupa tota la targeta i els controls i la llegenda hi suren
  // a sobre, en panells de vidre fosc.
  return (
    <div className="flex flex-col gap-2">
      {evitarEncreuamentComarca ? (
        <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3 py-1.5 text-[11px] text-[var(--text-secondary)]">
          {TEXTOS_MAPA.senseDadesAmbit}
        </p>
      ) : null}

      <div
        className="relative overflow-hidden rounded-[20px] border border-white/10 shadow-[0_18px_48px_rgba(0,0,0,0.35)]"
        style={{ backgroundColor: FONS_MAPA, minHeight: alcadaMapa }}
      >
        {!geometria.territoris && geometria.carregant ? (
          <div
            style={{ height: alcadaMapa }}
            className="flex items-center justify-center text-xs text-white/60"
          >
            {TEXTOS_MAPA.carregant}
          </div>
        ) : null}

        {geometria.territoris && !geometria.error && escala ? (
          <div
            className={cn(
              'grid',
              comparativa ? 'grid-cols-1 gap-px md:grid-cols-2' : 'grid-cols-1',
            )}
          >
            {capesVisibles.map((capa) => (
              <div key={capa.camp_valor} className="relative">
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
                  height={alcadaMapa}
                  cameraCommand={cameraCommand}
                  onReenquadra={enReenquadrar}
                />
                {comparativa ? (
                  <span
                    className={cn(
                      VIDRE,
                      'pointer-events-none absolute bottom-3 left-3 px-3 py-1.5 text-xs font-bold',
                    )}
                  >
                    {capa.etiqueta}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}

        {geometria.error ? (
          <div className="flex flex-col gap-1 p-4 text-white/80">
            <p className="text-[11px] text-white/60">{TEXTOS_MAPA.errorGeometria}</p>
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

        {/* Títol (dalt a l'esquerra) */}
        {!comparativa && titolMapa ? (
          <div
            className={cn(
              VIDRE,
              'pointer-events-none absolute top-3 left-3 max-w-[45%] px-3.5 py-2',
            )}
          >
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/55">
              <MapPin className="h-3 w-3" />
              {TEXTOS_MAPA.capes[capaGeografica]}
            </div>
            <div className="mt-0.5 text-sm font-bold leading-tight">{titolMapa}</div>
          </div>
        ) : null}

        {/* Controls (dalt a la dreta): mode, nivell i enquadraments d'Espanya */}
        <div className="absolute top-3 right-3 flex flex-col items-end gap-2">
          <div role="tablist" className={cn(VIDRE, 'inline-flex gap-0.5 p-1')}>
            {modeOptions.map((opcio) => {
              const actiu = opcio.value === activeMode;
              return (
                <button
                  key={opcio.value}
                  type="button"
                  role="tab"
                  aria-selected={actiu}
                  onClick={() => setModeMapa(consultaId, opcio.value)}
                  className={cn(
                    'cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors',
                    actiu
                      ? 'bg-[#fbd970] text-[#1a1306] shadow-[0_0_14px_rgba(251,217,112,0.35)]'
                      : 'text-white/70 hover:bg-white/10 hover:text-white',
                  )}
                >
                  {opcio.label}
                </button>
              );
            })}
          </div>

          {mostrarNivells ? (
            <div
              role="group"
              aria-label={TEXTOS_MAPA.controls.nivellAria}
              className={cn(VIDRE, 'inline-flex items-center gap-0.5 p-1')}
            >
              <Layers className="mx-1.5 h-3.5 w-3.5 text-white/55" />
              {nivellsDisponibles.map((opcioNivell) => {
                const actiu = opcioNivell === nivell;
                return (
                  <button
                    key={opcioNivell}
                    type="button"
                    onClick={() => seleccionarNivell(opcioNivell)}
                    className={cn(
                      'cursor-pointer rounded-lg px-2.5 py-0.5 text-[11px] font-semibold transition-colors',
                      actiu ? 'bg-white/15 text-white' : 'text-white/65 hover:text-white',
                    )}
                  >
                    {TEXTOS_MAPA.nivellsCurts[capaDeNivell(opcioNivell)]}
                  </button>
                );
              })}
            </div>
          ) : null}

          {mostrarEnquadraments ? (
            <div
              role="group"
              aria-label={TEXTOS_MAPA.controls.enquadramentAria}
              className={cn(VIDRE, 'inline-flex flex-wrap items-center gap-0.5 p-1')}
            >
              <Compass className="mx-1.5 h-3.5 w-3.5 text-white/55" />
              {ENQUADRAMENTS_ORDRE.map((preset) => {
                const actiu = preset === enquadrament;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => seleccionarEnquadrament(preset)}
                    className={cn(
                      'cursor-pointer rounded-lg px-2.5 py-0.5 text-[11px] font-semibold transition-colors',
                      actiu ? 'bg-white/15 text-white' : 'text-white/65 hover:text-white',
                    )}
                  >
                    {TEXTOS_MAPA.enquadraments[preset]}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* Llegenda (baix a l'esquerra) */}
        {geometria.territoris && !geometria.error && escala && !comparativa ? (
          <div
            className={cn(
              VIDRE,
              'absolute bottom-3 left-3 flex flex-col gap-1.5 px-3.5 py-2.5 text-[11px]',
            )}
          >
            {llegendaGradient ? (
              <>
                <span className="font-semibold text-white/85">{TEXTOS_MAPA.llegendaRelleu}</span>
                <span
                  aria-hidden="true"
                  className="block h-2 w-48 rounded-full"
                  style={{
                    background: GRADIENT_RELLEU_CSS,
                  }}
                />
                <span className="flex w-48 justify-between tabular-nums text-white/70">
                  <span>{formatValor(escala.min, campLlegenda)}</span>
                  {valorMitja !== null && escala.max > escala.min ? (
                    <span className="sr-only">{formatValor(valorMitja, campLlegenda)}</span>
                  ) : null}
                  <span>{formatValor(escala.max, campLlegenda)}</span>
                </span>
              </>
            ) : (
              rangsLlegenda(escala).map((r) => (
                <span key={r.color} className="flex items-center gap-2 tabular-nums text-white/80">
                  <span
                    className="inline-block h-2.5 w-5 rounded-sm"
                    style={{ backgroundColor: r.color }}
                  />
                  {formatValor(r.des, campLlegenda)} – {formatValor(r.fins, campLlegenda)}
                </span>
              ))
            )}
            <span className="flex items-center gap-2 text-white/60">
              <span
                className="inline-block h-2.5 w-5 rounded-sm border border-white/15"
                style={{ backgroundColor: TERRA_SENSE_DADA }}
              />
              {TEXTOS_MAPA.senseValor}
            </span>
          </div>
        ) : null}

        {geometria.carregant && geometria.territoris ? (
          <div
            className={cn(
              VIDRE,
              'pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 text-[11px] font-semibold',
            )}
          >
            {TEXTOS_MAPA.carregant}
          </div>
        ) : null}
      </div>

      {/* Font i notes, fora del mapa i discretes */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-[11px] text-[var(--text-secondary)]">
        {comparativa && escala ? (
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {rangsLlegenda(escala).map((r) => (
              <span key={r.color} className="flex items-center gap-1 tabular-nums">
                <span
                  className="inline-block h-2.5 w-4 rounded-sm"
                  style={{ backgroundColor: r.color }}
                />
                {formatValor(r.des, campLlegenda)} – {formatValor(r.fins, campLlegenda)}
              </span>
            ))}
          </span>
        ) : (
          <span />
        )}
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          {ambitActiu === 'espanya' ? (
            <span className="italic opacity-90">{TEXTOS_MAPA.notaCanaries}</span>
          ) : null}
          <span>{TEXTOS_MAPA.fonts[ambitActiu]}</span>
        </span>
      </div>
    </div>
  );
}
