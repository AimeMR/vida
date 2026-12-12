import 'maplibre-gl/dist/maplibre-gl.css';

import maplibregl, {
  type ExpressionSpecification,
  type FilterSpecification,
  type GeoJSONSource,
  type GeoJSONSourceSpecification,
  type IControl,
  type Map as MapLibreMap,
  type MapLayerMouseEvent,
} from 'maplibre-gl';
import { useEffect, useMemo, useRef } from 'react';

import type { Camp, CapaGeo, ModeMapa } from '@/api/types';
import { formatValor, type PaletteTokens } from '@/theme/format';
import { TEXTOS_MAPA } from '@/theme/textos/mapa';

import {
  contrastDeterministaCodi,
  type EscalaMapa,
  expressioColor,
  expressioColorDegradat,
  expressioNivellLineal,
  expressioNivellQuantil,
  FONS_MAPA,
  RAMPA_MAPA_CALOR,
  TERRA_CALOR,
  TERRA_SENSE_DADA,
} from './escala';
import {
  type AmbitMapa,
  type CapaGeografica,
  centreRequadre,
  crearIndexValors,
  type LimitsMapa,
  limitsPerAmbit,
  REQUADRE_CANARIES,
  type Territoris,
} from './geometries';
import './mapa.css';

const MAX_ZOOM = 15;
// El mode «Relleu» (E14) és un relleu topogràfic vist des de dalt: sense inclinar la càmera.
const PITCH_EXTRUSIO = 0;
// Entrada cinematogràfica (E14): el mapa obre pla i des de dalt; quan es veu a la pantalla, la
// càmera s'inclina cap al 3D i els territoris creixen des de terra.
const ENTRADA_CAMERA_MS = 1900;
const ENTRADA_CREIXEMENT_MS = 1600;
const ENTRADA_RETARD_MS = 250;
const CANVI_MODE_CREIXEMENT_MS = 1100;

function suauSortida(t: number): number {
  return 1 - (1 - t) ** 3;
}

function suauEntradaSortida(t: number): number {
  return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
}

function menysMoviment(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
const BEARING_EXTRUSIO = 0;

const LAYER_BASE_3D = 'territoris-base-3d';
const LAYER_OMBRA = 'territoris-ombra';
const LAYER_FILL = 'territoris-fill';
const LAYER_CALOR = 'calor';
const LAYER_VORA = 'territoris-vora';
const LAYER_HOVER = 'territoris-hover';
const LAYER_MARC_CANARIES = 'marc-canaries';
const LAYER_EXTRUSIO = 'territoris-extrusio';
const LAYER_HALO = 'territoris-halo';
const SOURCE_TERRITORIS = 'territoris';
const SOURCE_CENTRES = 'centres';
// Relleu topogràfic (E14), vist des de dalt i dibuixat en 2D, com una maqueta de capes: cada
// territori és una muntanya de k + 1 capes, cada una més petita que la de sota, on k és la seva
// classe (5 quantils). Cada capa puja un color de la rampa: la base de tots és violeta i el cim
// té el color del valor. Llum des de dalt a l'esquerra: cada capa fa una ombra petita a baix a la
// dreta sobre la de sota, i així es llegeix com a muntanya (cap amunt), no com a forat.
const SOURCE_CONTORNS = 'contorns';
const MAX_CLASSES = 5;
const ESCALA_CAPA = 0.16; // cada capa és un 16 % més petita que la de sota
const capaTopo = (nom: string, k: number) => `topo-${nom}-${k}`;
/** Desplaçament de l'ombra (px) de cada capa sobre la de sota. */
const OMBRA_CAPA_PX = 2.2;
/** Paral·laxi del Relleu (botó dret): desplaçament màxim (px) entre una capa i la de sota. */
const PARALLAXI_MAX_PX = 3.5;
/** Px de desplaçament per capa per cada px que s'arrossega el ratolí. */
const PARALLAXI_SENSIBILITAT = 0.025;
const SOURCE_MARC_CANARIES = 'marc-canaries-src';

const COLOR_VORA_NORMAL = 'rgba(255, 255, 255, 0.22)';
const COLOR_VORA_CALOR = 'rgba(255, 255, 255, 0.12)';
/** Vora del Relleu: blanc càlid i més gruixuda, perquè separi bé les comarques sobre les bases fosques. */
const COLOR_VORA_RELLEU = 'rgba(255, 240, 214, 0.85)';
const COLOR_OMBRA_3D = '#000000';
const COLOR_MARC_CANARIES = 'rgba(255, 255, 255, 0.35)';

const EMPTY_FC = {
  type: 'FeatureCollection' as const,
  features: [],
};

const [[CAN_MIN_X, CAN_MIN_Y], [CAN_MAX_X, CAN_MAX_Y]] = REQUADRE_CANARIES;

const MARC_CANARIES_FC = {
  type: 'FeatureCollection' as const,
  features: [
    {
      type: 'Feature' as const,
      properties: {},
      geometry: {
        type: 'LineString' as const,
        coordinates: [
          [CAN_MIN_X, CAN_MIN_Y],
          [CAN_MAX_X, CAN_MIN_Y],
          [CAN_MAX_X, CAN_MAX_Y],
          [CAN_MIN_X, CAN_MAX_Y],
          [CAN_MIN_X, CAN_MIN_Y],
        ],
      },
    },
  ],
};

export interface CameraCommand {
  seq: number;
  bounds: LimitsMapa;
  animate?: boolean;
}

export interface MapaCapaProps {
  territoris: Territoris;
  capaGeografica: CapaGeografica;
  ambit: AmbitMapa;
  capa: CapaGeo;
  camp: Camp | null;
  etiquetes: Record<string, string>;
  evitarEncreuamentComarca?: boolean;
  permetreComarcaCatalanaEnEspanya?: boolean;
  mode: Exclude<ModeMapa, 'comparativa'>;
  escala: EscalaMapa;
  palette: PaletteTokens;
  height: number;
  cameraCommand?: CameraCommand | null;
  onReenquadra?: () => void;
  onMapa?: (map: MapLibreMap | null) => void;
}

function minZoomPerAmbit(ambit: AmbitMapa): number {
  return ambit === 'espanya' ? 3.4 : 5.8;
}

function ambValors(
  territoris: Territoris,
  capa: CapaGeo,
  etiquetes: Record<string, string>,
  capaGeografica: CapaGeografica,
  evitarEncreuamentComarca: boolean,
  permetreComarcaCatalanaEnEspanya: boolean,
) {
  const index = crearIndexValors(
    capa,
    etiquetes,
    capaGeografica,
    evitarEncreuamentComarca,
    permetreComarcaCatalanaEnEspanya,
  );
  return {
    type: 'FeatureCollection' as const,
    features: territoris.features.map((t) => {
      const codi = t.properties.codi;
      const valor = index.valorDe(codi);
      return {
        ...t,
        properties: {
          codi,
          nom: index.etiquetaDe(codi, t.properties.nom),
          ...(typeof valor === 'number'
            ? {
                valor,
                contrast_codi: contrastDeterministaCodi(codi),
              }
            : {}),
        },
      };
    }),
  };
}

function centres(dades: ReturnType<typeof ambValors>) {
  return {
    type: 'FeatureCollection' as const,
    features: dades.features
      .filter((f) => 'valor' in f.properties)
      .map((f) => ({
        type: 'Feature' as const,
        properties: f.properties,
        geometry: { type: 'Point' as const, coordinates: centreRequadre(f) },
      })),
  };
}

type Anell = number[][];

function encongirAnell(anell: Anell, factor: number): Anell {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x = 0, y = 0] of anell) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return anell.map(([x = 0, y = 0]) => [cx + (x - cx) * factor, cy + (y - cy) * factor]);
}

/** Classe (0..n-1) d'un valor segons els talls de l'escala: la mateixa que el color. */
function classeDe(valor: number, talls: readonly number[]): number {
  let k = 0;
  for (const tall of talls) if (valor >= tall) k += 1;
  return k;
}

/**
 * Capes de la muntanya: per a cada territori de classe k, k + 1 còpies concèntriques del seu
 * contorn (100 %, 84 %, 68 %…), cada una amb el seu `nivell`. És presentació de la classe que ja
 * té el color, no una dada nova.
 */
function contorns(dades: ReturnType<typeof ambValors>, escala: EscalaMapa) {
  const features: Array<{
    type: 'Feature';
    properties: { nivell: number; codi: unknown };
    geometry: { type: 'Polygon'; coordinates: Anell[] };
  }> = [];
  // Primer totes les capes 0, després les 1… (l'ordre de dibuix dins de cada capa no importa).
  for (const f of dades.features) {
    const valor = (f.properties as { valor?: unknown }).valor;
    if (typeof valor !== 'number') continue;
    const classe = Math.min(MAX_CLASSES - 1, classeDe(valor, escala.talls));
    const g = f.geometry as unknown as { type: string; coordinates: unknown };
    const exteriors: Anell[] =
      g.type === 'Polygon'
        ? [(g.coordinates as Anell[])[0] ?? []]
        : g.type === 'MultiPolygon'
          ? (g.coordinates as Anell[][]).map((pol) => pol[0] ?? [])
          : [];
    for (const anell of exteriors) {
      if (anell.length < 4) continue;
      for (let nivell = 0; nivell <= classe; nivell += 1) {
        features.push({
          type: 'Feature',
          properties: { nivell, codi: (f.properties as { codi?: unknown }).codi },
          geometry: {
            type: 'Polygon',
            coordinates: [nivell === 0 ? anell : encongirAnell(anell, 1 - nivell * ESCALA_CAPA)],
          },
        });
      }
    }
  }
  return { type: 'FeatureCollection' as const, features };
}

/**
 * Altura 3D proporcional al valor (mínim → 15 %, màxim → 100 %), baixa com una maqueta, àmbit (Catalunya vs Espanya) i zoom, amb una micro-variació
 * determinista per `codi` (±3 %) perquè dos prismes contigus amb valors gairebé idèntics
 * generin una aresta lateral ombrejada llegible.
 */
function expressioAlturaExtrusio(
  escala: EscalaMapa,
  ambit: AmbitMapa,
  creixement = 1,
): ExpressionSpecification {
  const valorNorm = expressioNivellLineal(escala, 0.15);
  const modulacioMicro = ['+', 1, ['*', ['coalesce', ['get', 'contrast_codi'], 0], 0.9]];
  const alturaRelativa = ['*', valorNorm, modulacioMicro];

  const parades: Array<[number, number]> =
    ambit === 'espanya'
      ? [
          [4, 60_000],
          [6, 30_000],
          [8, 10_000],
          [10, 3_300],
          [12, 1_000],
          [15, 220],
        ]
      : [
          [5, 16_000],
          [7, 6_500],
          [9, 2_400],
          [11, 860],
          [13, 280],
          [15, 95],
        ];

  const expr: unknown[] = ['interpolate', ['linear'], ['zoom']];
  for (const [zoom, alturaMax] of parades) {
    expr.push(zoom, ['*', alturaRelativa, alturaMax * creixement]);
  }
  return expr as ExpressionSpecification;
}

function expressioPesCalor(escala: EscalaMapa): ExpressionSpecification {
  return expressioNivellQuantil(escala, 0.32) as ExpressionSpecification;
}

function expressioRadiCalor(pocsPunts: boolean): ExpressionSpecification {
  return (
    pocsPunts
      ? ['interpolate', ['linear'], ['zoom'], 4, 15, 6, 22, 8, 32, 10, 46, 12, 64, 15, 88]
      : ['interpolate', ['linear'], ['zoom'], 4, 6, 6, 10, 8, 16, 10, 25, 12, 37, 15, 55]
  ) as ExpressionSpecification;
}

function expressioIntensitatCalor(pocsPunts: boolean): ExpressionSpecification {
  return (
    pocsPunts
      ? ['interpolate', ['linear'], ['zoom'], 4, 1.45, 7, 1.75, 10, 2.05, 13, 2.35, 15, 2.6]
      : ['interpolate', ['linear'], ['zoom'], 4, 0.9, 7, 1.25, 10, 1.6, 13, 1.95, 15, 2.25]
  ) as ExpressionSpecification;
}

function expressioGruixVora(moltsTerritoris: boolean): ExpressionSpecification {
  return (
    moltsTerritoris
      ? [
          'interpolate',
          ['linear'],
          ['zoom'],
          4,
          0.14,
          6,
          0.24,
          8,
          0.42,
          10,
          0.72,
          12,
          1.05,
          15,
          1.5,
        ]
      : ['interpolate', ['linear'], ['zoom'], 4, 0.55, 7, 0.85, 10, 1.25, 13, 1.7, 15, 2.1]
  ) as ExpressionSpecification;
}

/** Vora del Relleu: més gruixuda que la normal (la separació entre comarques ha de ser nítida). */
function expressioGruixVoraRelleu(moltsTerritoris: boolean): ExpressionSpecification {
  return (
    moltsTerritoris
      ? ['interpolate', ['linear'], ['zoom'], 4, 0.35, 8, 0.8, 12, 1.6, 15, 2.2]
      : ['interpolate', ['linear'], ['zoom'], 4, 1.1, 7, 1.5, 10, 2.1, 13, 2.6, 15, 3]
  ) as ExpressionSpecification;
}

function expressioOpacitatVora(
  moltsTerritoris: boolean,
  mode: Exclude<ModeMapa, 'comparativa'>,
): ExpressionSpecification | number {
  if (mode === 'calor') {
    return (
      moltsTerritoris ? ['interpolate', ['linear'], ['zoom'], 4, 0.24, 7, 0.38, 11, 0.62] : 0.62
    ) as ExpressionSpecification | number;
  }
  if (mode === 'extrusio') {
    return moltsTerritoris ? 0.6 : 0.95;
  }
  return (
    moltsTerritoris
      ? ['interpolate', ['linear'], ['zoom'], 4, 0.28, 6, 0.44, 8, 0.62, 11, 0.8]
      : 0.78
  ) as ExpressionSpecification | number;
}

function crearIconaReenquadra(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const camins = ['M15 3h6v6', 'M9 21H3v-6', 'M21 3l-7 7', 'M3 21l7-7'];
  for (const d of camins) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
  }
  return svg;
}

/** Control natiu de MapLibre al costat de NavigationControl per tornar als límits de l'àmbit. */
class ReenquadraControl implements IControl {
  private contenidor: HTMLDivElement | null = null;
  private onClick: () => void;

  constructor(onClick: () => void) {
    this.onClick = onClick;
  }

  onAdd(): HTMLElement {
    const grup = document.createElement('div');
    grup.className = 'maplibregl-ctrl maplibregl-ctrl-group';

    const boto = document.createElement('button');
    boto.type = 'button';
    boto.title = TEXTOS_MAPA.controls.reenquadra;
    boto.setAttribute('aria-label', TEXTOS_MAPA.controls.reenquadra);
    boto.style.display = 'flex';
    boto.style.alignItems = 'center';
    boto.style.justifyContent = 'center';
    boto.style.color = '#1f1d1a';
    boto.appendChild(crearIconaReenquadra());
    boto.addEventListener('click', this.onClick);

    grup.appendChild(boto);
    this.contenidor = grup;
    return grup;
  }

  onRemove(): void {
    this.contenidor?.remove();
    this.contenidor = null;
  }
}

export function MapaCapa({
  territoris,
  capaGeografica,
  ambit,
  capa,
  camp,
  etiquetes,
  evitarEncreuamentComarca = false,
  permetreComarcaCatalanaEnEspanya = false,
  mode,
  escala,
  palette,
  height,
  cameraCommand = null,
  onReenquadra,
  onMapa,
}: MapaCapaProps) {
  const contenidor = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const loadedRef = useRef(false);
  const hoveredIdRef = useRef<string | null>(null);
  const prevModeRef = useRef<Exclude<ModeMapa, 'comparativa'>>(mode);
  const lastCameraSeqRef = useRef<number | null>(cameraCommand?.seq ?? null);
  const lastDadesRef = useRef<ReturnType<typeof ambValors> | null>(null);
  const lastCentresRef = useRef<ReturnType<typeof centres> | null>(null);
  // Entrada: factor d'alçada de l'extrusió (0..1), animació en curs i si ja s'ha fet.
  const creixementRef = useRef(1);
  const animCreixementRef = useRef(0);
  const entradaPendentRef = useRef(false);
  // Etiquetes flotants dels 3 territoris amb el valor més alt (E14).
  const destacatsRef = useRef<maplibregl.Marker[]>([]);

  const onMapaRef = useRef(onMapa);
  onMapaRef.current = onMapa;
  const onReenquadraRef = useRef(onReenquadra);
  onReenquadraRef.current = onReenquadra;

  const dades = useMemo(
    () =>
      ambValors(
        territoris,
        capa,
        etiquetes,
        capaGeografica,
        evitarEncreuamentComarca,
        permetreComarcaCatalanaEnEspanya,
      ),
    [
      territoris,
      capa,
      etiquetes,
      capaGeografica,
      evitarEncreuamentComarca,
      permetreComarcaCatalanaEnEspanya,
    ],
  );

  const dadesCentres = useMemo(() => (mode === 'calor' ? centres(dades) : null), [dades, mode]);
  const dadesContorns = useMemo(
    () => (mode === 'extrusio' ? contorns(dades, escala) : null),
    [dades, mode, escala],
  );

  const estatRef = useRef({
    territoris,
    dades,
    dadesCentres,
    dadesContorns,
    ambit,
    capa,
    camp,
    mode,
    escala,
    palette,
    cameraCommand,
  });
  estatRef.current = {
    territoris,
    dades,
    dadesCentres,
    dadesContorns,
    ambit,
    capa,
    camp,
    mode,
    escala,
    palette,
    cameraCommand,
  };

  // --- Creixement del relleu (entrada i canvi a «Relleu»): les ombres s'allarguen ---
  // Paral·laxi (botó dret): cada capa es desplaça k vegades el vector; l'ombra de la capa queda on
  // seria la capa de sota, i la franja entre totes dues fa de «paret» del pastís.
  const parallaxiRef = useRef<[number, number]>([0, 0]);
  const aplicarAlcada = (map: MapLibreMap) => {
    const d = OMBRA_CAPA_PX * creixementRef.current;
    const [px, py] = parallaxiRef.current;
    for (let k = 0; k < MAX_CLASSES; k += 1) {
      if (!map.getLayer(capaTopo('ombra', k))) continue;
      const base = Math.max(0, k - 1);
      map.setPaintProperty(capaTopo('ombra', k), 'fill-translate', [px * base + d, py * base + d]);
      map.setPaintProperty(capaTopo('pla', k), 'fill-translate', [px * k, py * k]);
      map.setPaintProperty(capaTopo('corba', k), 'line-translate', [px * k, py * k]);
    }
  };

  const aturarCreixement = (map: MapLibreMap | null, completar: boolean) => {
    if (animCreixementRef.current) cancelAnimationFrame(animCreixementRef.current);
    animCreixementRef.current = 0;
    if (completar && creixementRef.current < 1) {
      creixementRef.current = 1;
      if (map && loadedRef.current) aplicarAlcada(map);
    }
  };

  const ferCreixer = (map: MapLibreMap, duradaMs: number, retardMs = 0) => {
    aturarCreixement(map, false);
    creixementRef.current = 0;
    aplicarAlcada(map);
    const inici = performance.now() + retardMs;
    const pas = (ara: number) => {
      const t = Math.min(1, Math.max(0, (ara - inici) / duradaMs));
      creixementRef.current = suauSortida(t);
      aplicarAlcada(map);
      animCreixementRef.current = t < 1 ? requestAnimationFrame(pas) : 0;
    };
    animCreixementRef.current = requestAnimationFrame(pas);
  };

  // --- Etiquetes dels 3 valors més alts (nom i xifra, llegibles sense passar el ratolí) ---
  const treureDestacats = () => {
    for (const m of destacatsRef.current) m.remove();
    destacatsRef.current = [];
  };

  const actualitzarDestacats = (map: MapLibreMap) => {
    treureDestacats();
    const { dades: curDades, camp: curCamp } = estatRef.current;
    const ambValor = curDades.features.filter(
      (f): f is typeof f & { properties: { valor: number } } =>
        typeof (f.properties as { valor?: unknown }).valor === 'number',
    );
    // Ordenar per mostrar els més alts: presentació, no un càlcul nou.
    const top = [...ambValor].sort((a, b) => b.properties.valor - a.properties.valor).slice(0, 3);
    top.forEach((f, i) => {
      const el = document.createElement('div');
      el.className = 'vida-destacat';
      el.style.setProperty('--retard', `${0.9 + i * 0.15}s`);
      const caixa = document.createElement('div');
      caixa.className = 'vida-destacat-caixa';
      const pos = document.createElement('span');
      pos.className = 'vida-destacat-pos';
      pos.textContent = String(i + 1);
      const text = document.createElement('span');
      text.className = 'vida-destacat-text';
      const nom = document.createElement('strong');
      nom.textContent = String((f.properties as { nom?: string }).nom ?? '');
      const valor = document.createElement('span');
      valor.textContent = formatValor(f.properties.valor, curCamp);
      text.append(nom, valor);
      caixa.append(pos, text);
      const tija = document.createElement('div');
      tija.className = 'vida-destacat-tija';
      el.append(caixa, tija);
      destacatsRef.current.push(
        new maplibregl.Marker({ element: el, anchor: 'bottom' })
          .setLngLat(centreRequadre(f))
          .addTo(map),
      );
    });
  };

  /** Marca o desmarca el hover d'un territori al pla i al relleu (si hi és). */
  const posarHover = (map: MapLibreMap, codi: string, hover: boolean) => {
    for (const font of [SOURCE_TERRITORIS]) {
      if (map.getSource(font)) map.setFeatureState({ source: font, id: codi }, { hover });
    }
  };

  const netejarHover = (map: MapLibreMap) => {
    if (hoveredIdRef.current !== null && map.getSource(SOURCE_TERRITORIS)) {
      posarHover(map, hoveredIdRef.current, false);
      hoveredIdRef.current = null;
    }
    map.getCanvas().style.cursor = '';
    popupRef.current?.remove();
  };

  const aplicarEstatActual = (map: MapLibreMap) => {
    if (!loadedRef.current) return;
    const {
      territoris: curTerritoris,
      dades: curDades,
      dadesCentres: curCentres,
      dadesContorns: curContorns,
      ambit: curAmbit,
      mode: curMode,
      escala: curEscala,
    } = estatRef.current;

    map.setPaintProperty('fons', 'background-color', FONS_MAPA);
    map.setMinZoom(minZoomPerAmbit(curAmbit));

    const fontTerritoris = map.getSource(SOURCE_TERRITORIS) as GeoJSONSource | undefined;
    if (fontTerritoris && lastDadesRef.current !== curDades) {
      netejarHover(map);
      fontTerritoris.setData(curDades as unknown as GeoJSON.GeoJSON);
      lastDadesRef.current = curDades;
    }

    const fontCentres = map.getSource(SOURCE_CENTRES) as GeoJSONSource | undefined;
    if (fontCentres && curCentres && lastCentresRef.current !== curCentres) {
      fontCentres.setData(curCentres as unknown as GeoJSON.GeoJSON);
      lastCentresRef.current = curCentres;
    }

    const fontContorns = map.getSource(SOURCE_CONTORNS) as GeoJSONSource | undefined;
    if (fontContorns && curContorns) {
      fontContorns.setData(curContorns as unknown as GeoJSON.GeoJSON);
    }

    const colorCoropleta = expressioColor(curEscala, TERRA_SENSE_DADA) as ExpressionSpecification;
    const colorDegradat = expressioColorDegradat(
      curEscala,
      TERRA_SENSE_DADA,
    ) as ExpressionSpecification;
    const moltsTerritoris = curTerritoris.features.length > 500;
    const pocsPuntsCalor = (curCentres?.features.length ?? curTerritoris.features.length) <= 80;

    // Visibilitats per mode (sense recrear ni destruir capes ni el mapa)
    map.setLayoutProperty(LAYER_BASE_3D, 'visibility', curMode === 'extrusio' ? 'visible' : 'none');
    map.setLayoutProperty(LAYER_OMBRA, 'visibility', 'none');
    map.setLayoutProperty(LAYER_FILL, 'visibility', curMode === 'extrusio' ? 'none' : 'visible');
    map.setLayoutProperty(LAYER_EXTRUSIO, 'visibility', 'none'); // el 3D inclinat ja no es fa servir
    map.setLayoutProperty(LAYER_CALOR, 'visibility', curMode === 'calor' ? 'visible' : 'none');
    map.setLayoutProperty(LAYER_VORA, 'visibility', 'visible');
    map.setLayoutProperty(LAYER_HOVER, 'visibility', 'visible');

    // Relleu topogràfic: per capes, de baix a dalt (ombra de la capa, capa, contorn). Cada capa
    // es pinta amb el color de la rampa del seu nivell: el cim té el color del valor.
    for (let k = 0; k < MAX_CLASSES; k += 1) {
      const visible = curMode === 'extrusio' ? 'visible' : 'none';
      const filtre = ['==', ['get', 'nivell'], k] as FilterSpecification;
      for (const nom of ['ombra', 'pla', 'corba']) {
        map.setLayoutProperty(capaTopo(nom, k), 'visibility', visible);
        map.setFilter(capaTopo(nom, k), filtre);
      }
      const color = curEscala.colors[Math.min(k, curEscala.colors.length - 1)] ?? TERRA_SENSE_DADA;
      map.setPaintProperty(capaTopo('pla', k), 'fill-color', color);
    }
    // En Relleu, el botó dret fa la paral·laxi (no gira la càmera).
    if (curMode === 'extrusio') map.dragRotate.disable();
    else map.dragRotate.enable();
    aplicarAlcada(map);
    map.setLayoutProperty(
      LAYER_MARC_CANARIES,
      'visibility',
      curAmbit === 'espanya' ? 'visible' : 'none',
    );

    // Mode Normal / base fosca per al mapa de calor
    map.setPaintProperty(
      LAYER_FILL,
      'fill-color',
      curMode === 'calor' ? TERRA_CALOR : colorCoropleta,
    );
    map.setPaintProperty(
      LAYER_FILL,
      'fill-opacity',
      curMode === 'calor'
        ? 0.96
        : ([
            'case',
            ['boolean', ['feature-state', 'hover'], false],
            1,
            0.94,
          ] as ExpressionSpecification),
    );

    // Relleu 3D (extrusió) amb degradat continu, ombres laterals calibrades i ressaltat hover nítid
    map.setPaintProperty(LAYER_BASE_3D, 'fill-color', TERRA_SENSE_DADA);
    map.setPaintProperty(LAYER_BASE_3D, 'fill-opacity', 0.96);
    map.setPaintProperty(LAYER_OMBRA, 'fill-color', COLOR_OMBRA_3D);
    map.setPaintProperty(LAYER_OMBRA, 'fill-opacity', 0.35);
    map.setPaintProperty(LAYER_OMBRA, 'fill-translate', [6, 8]);

    map.setPaintProperty(LAYER_EXTRUSIO, 'fill-extrusion-color', [
      'case',
      ['boolean', ['feature-state', 'hover'], false],
      '#fff6d8',
      colorDegradat,
    ] as ExpressionSpecification);
    map.setPaintProperty(
      LAYER_EXTRUSIO,
      'fill-extrusion-height',
      expressioAlturaExtrusio(curEscala, curAmbit, creixementRef.current),
    );
    map.setPaintProperty(LAYER_EXTRUSIO, 'fill-extrusion-base', 0);
    map.setPaintProperty(LAYER_EXTRUSIO, 'fill-extrusion-opacity', 1);
    // Cares llises, com el paper: la llum ja separa la tapa (clara) de les parets (fosques).
    map.setPaintProperty(LAYER_EXTRUSIO, 'fill-extrusion-vertical-gradient', false);

    // Mapa de calor: punts tèrmics de groc clar a vermell fort (zoom 4..15)
    map.setPaintProperty(LAYER_CALOR, 'heatmap-weight', expressioPesCalor(curEscala));
    map.setPaintProperty(LAYER_CALOR, 'heatmap-radius', expressioRadiCalor(pocsPuntsCalor));
    map.setPaintProperty(
      LAYER_CALOR,
      'heatmap-intensity',
      expressioIntensitatCalor(pocsPuntsCalor),
    );
    map.setPaintProperty(LAYER_CALOR, 'heatmap-opacity', 0.85);
    map.setPaintProperty(LAYER_CALOR, 'heatmap-color', [
      'interpolate',
      ['linear'],
      ['heatmap-density'],
      0,
      'rgba(106, 51, 160, 0)',
      0.15,
      'rgba(106, 51, 160, 0.45)',
      0.35,
      RAMPA_MAPA_CALOR[1] ?? '#a3358a',
      0.55,
      RAMPA_MAPA_CALOR[2] ?? '#d4496c',
      0.75,
      RAMPA_MAPA_CALOR[3] ?? '#f27f43',
      0.9,
      RAMPA_MAPA_CALOR[4] ?? '#fbbd47',
      1,
      RAMPA_MAPA_CALOR[5] ?? '#fde68a',
    ]);

    // Contorns vectorials interpolats per zoom (no empasten els 8.131 municipis a zoom baix)
    map.setPaintProperty(
      LAYER_VORA,
      'line-color',
      curMode === 'calor'
        ? COLOR_VORA_CALOR
        : curMode === 'extrusio'
          ? COLOR_VORA_RELLEU
          : COLOR_VORA_NORMAL,
    );
    map.setPaintProperty(
      LAYER_VORA,
      'line-width',
      curMode === 'extrusio'
        ? expressioGruixVoraRelleu(moltsTerritoris)
        : expressioGruixVora(moltsTerritoris),
    );
    map.setPaintProperty(
      LAYER_VORA,
      'line-opacity',
      expressioOpacitatVora(moltsTerritoris, curMode),
    );

    // Ressaltat hover en blanc nítid sobre el fons blau marí
    map.setPaintProperty(LAYER_HOVER, 'line-color', '#ffffff');
    map.setPaintProperty(LAYER_HOVER, 'line-width', [
      'interpolate',
      ['linear'],
      ['zoom'],
      4,
      2.0,
      8,
      2.6,
      12,
      3.2,
      15,
      3.8,
    ]);
    map.setPaintProperty(LAYER_HOVER, 'line-opacity', [
      'case',
      ['boolean', ['feature-state', 'hover'], false],
      1,
      0,
    ]);
    actualitzarDestacats(map);
  };

  // 1. Creació única de la instància MapLibre (mai es destrueix en canviar de mode ni d'àmbit)
  useEffect(() => {
    const element = contenidor.current;
    if (!element) return;

    const inicial = estatRef.current;
    const limitsInicials = inicial.cameraCommand?.bounds ?? limitsPerAmbit(inicial.ambit, 'estat');
    const dpr = typeof window !== 'undefined' ? Math.max(1, window.devicePixelRatio || 1) : 1;
    // Entrada cinematogràfica només si obre en Relleu 3D i l'usuari no demana menys moviment.
    const entrada = inicial.mode === 'extrusio' && !menysMoviment();
    entradaPendentRef.current = entrada;
    creixementRef.current = entrada ? 0 : 1;

    const map = new maplibregl.Map({
      container: element,
      style: {
        version: 8,
        // Llum lateral obliqua calibrada perquè les cares verticals de prismes veïns contrastin en 3D
        light: {
          anchor: 'viewport',
          color: '#ffe7bf',
          intensity: 0.5,
          position: [1.5, 150, 48],
        },
        // Cel nocturn amb una lluentor càlida a l'horitzó (només es veu amb el mapa inclinat).
        sky: {
          'sky-color': FONS_MAPA,
          'horizon-color': '#3b2a14',
          'fog-color': FONS_MAPA,
          'sky-horizon-blend': 0.7,
          'horizon-fog-blend': 0.6,
          'fog-ground-blend': 0.75,
          'atmosphere-blend': 0,
        },
        sources: {},
        layers: [
          {
            id: 'fons',
            type: 'background',
            paint: { 'background-color': FONS_MAPA },
          },
        ],
      },
      bounds: limitsInicials,
      fitBoundsOptions: { padding: 16 },
      minZoom: minZoomPerAmbit(inicial.ambit),
      maxZoom: MAX_ZOOM,
      pitch: inicial.mode === 'extrusio' && !entrada ? PITCH_EXTRUSIO : 0,
      bearing: inicial.mode === 'extrusio' && !entrada ? BEARING_EXTRUSIO : 0,
      scrollZoom: true,
      doubleClickZoom: true,
      dragPan: true,
      dragRotate: true,
      touchZoomRotate: true,
      pitchWithRotate: true,
      keyboard: true,
      pixelRatio: dpr,
      attributionControl: false,
      canvasContextAttributes: { preserveDrawingBuffer: true },
    });

    map.addControl(
      new maplibregl.NavigationControl({
        showCompass: true,
        showZoom: true,
        visualizePitch: true,
      }),
      'bottom-right',
    );
    map.addControl(
      new ReenquadraControl(() => {
        const cur = estatRef.current;
        map.setMinZoom(minZoomPerAmbit(cur.ambit));
        map.fitBounds(limitsPerAmbit(cur.ambit, 'estat'), {
          padding: 16,
          duration: 550,
          pitch: cur.mode === 'extrusio' ? PITCH_EXTRUSIO : 0,
          bearing: cur.mode === 'extrusio' ? BEARING_EXTRUSIO : 0,
        });
        parallaxiRef.current = [0, 0];
        if (loadedRef.current) aplicarAlcada(map);
        onReenquadraRef.current?.();
      }),
      'bottom-right',
    );

    const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10 });
    mapRef.current = map;
    popupRef.current = popup;
    loadedRef.current = false;
    lastDadesRef.current = null;
    lastCentresRef.current = null;
    hoveredIdRef.current = null;

    // L'entrada comença quan el mapa ja té dades i es veu almenys un terç a la pantalla.
    let visible = false;
    const provarEntrada = () => {
      if (!entradaPendentRef.current || !visible || !loadedRef.current) return;
      entradaPendentRef.current = false;
      if (estatRef.current.mode !== 'extrusio') {
        aturarCreixement(map, true);
        return;
      }
      const zoom = map.getZoom();
      map.jumpTo({ zoom: zoom - 0.6 });
      map.easeTo({ zoom, duration: ENTRADA_CAMERA_MS, easing: suauEntradaSortida });
      ferCreixer(map, ENTRADA_CREIXEMENT_MS, ENTRADA_RETARD_MS);
    };
    const visor = new IntersectionObserver(
      ([e]) => {
        visible = Boolean(e?.isIntersecting);
        provarEntrada();
      },
      { threshold: 0.35 },
    );
    visor.observe(element);
    // Si l'usuari toca el mapa a mig créixer, s'acaba de cop (la càmera ja la para MapLibre).
    const interromprEntrada = () => {
      entradaPendentRef.current = false;
      if (animCreixementRef.current) aturarCreixement(map, true);
    };
    map.on('mousedown', interromprEntrada);
    map.on('touchstart', interromprEntrada);
    map.on('wheel', interromprEntrada);

    // Paral·laxi del Relleu: arrossegar amb el botó dret inclina el «pastís» una mica i el deixa així.
    const llenç = map.getCanvasContainer();
    let arrossegant: { x: number; y: number; px: number; py: number } | null = null;
    const limitar = (v: number) => Math.max(-PARALLAXI_MAX_PX, Math.min(PARALLAXI_MAX_PX, v));
    const enMenuContextual = (e: MouseEvent) => {
      if (estatRef.current.mode === 'extrusio') e.preventDefault();
    };
    const enBaixar = (e: MouseEvent) => {
      if (e.button !== 2 || estatRef.current.mode !== 'extrusio') return;
      const [px, py] = parallaxiRef.current;
      arrossegant = { x: e.clientX, y: e.clientY, px, py };
      e.preventDefault();
    };
    const enMoureParallaxi = (e: MouseEvent) => {
      if (!arrossegant || !loadedRef.current) return;
      parallaxiRef.current = [
        limitar(arrossegant.px + (e.clientX - arrossegant.x) * PARALLAXI_SENSIBILITAT),
        limitar(arrossegant.py + (e.clientY - arrossegant.y) * PARALLAXI_SENSIBILITAT),
      ];
      aplicarAlcada(map);
    };
    const enAixecar = () => {
      arrossegant = null;
    };
    llenç.addEventListener('contextmenu', enMenuContextual);
    llenç.addEventListener('mousedown', enBaixar);
    window.addEventListener('mousemove', enMoureParallaxi);
    window.addEventListener('mouseup', enAixecar);

    map.on('load', () => {
      loadedRef.current = true;

      map.addSource(SOURCE_TERRITORIS, {
        type: 'geojson',
        data: EMPTY_FC,
        promoteId: 'codi',
      } as GeoJSONSourceSpecification);
      map.addSource(SOURCE_CONTORNS, {
        type: 'geojson',
        data: EMPTY_FC,
      } as GeoJSONSourceSpecification);
      map.addSource(SOURCE_CENTRES, {
        type: 'geojson',
        data: EMPTY_FC,
      } as GeoJSONSourceSpecification);
      map.addSource(SOURCE_MARC_CANARIES, {
        type: 'geojson',
        data: MARC_CANARIES_FC,
      } as GeoJSONSourceSpecification);

      // Halo càlid (E14): sota tots els polígons, de manera que només es veu per fora.
      map.addLayer({
        id: LAYER_HALO,
        type: 'line',
        source: SOURCE_TERRITORIS,
        layout: { 'line-join': 'round' },
        paint: {
          'line-color': '#fbbd47',
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 7, 8, 14, 12, 22],
          'line-blur': ['interpolate', ['linear'], ['zoom'], 5, 6, 8, 12, 12, 18],
          'line-opacity': 0.3,
        },
      });

      map.addLayer({
        id: LAYER_BASE_3D,
        type: 'fill',
        source: SOURCE_TERRITORIS,
        layout: { visibility: 'none' },
        paint: { 'fill-color': TERRA_SENSE_DADA, 'fill-opacity': 0.96 },
      });

      map.addLayer({
        id: LAYER_OMBRA,
        type: 'fill',
        source: SOURCE_TERRITORIS,
        filter: ['has', 'valor'],
        layout: { visibility: 'none' },
        paint: {
          'fill-color': COLOR_OMBRA_3D,
          'fill-opacity': 0.54,
          'fill-translate': [8, 10],
          'fill-translate-anchor': 'viewport',
        },
      });

      map.addLayer({
        id: LAYER_FILL,
        type: 'fill',
        source: SOURCE_TERRITORIS,
        layout: { visibility: 'visible' },
        paint: { 'fill-color': TERRA_SENSE_DADA, 'fill-opacity': 0.94 },
      });

      for (let k = 0; k < MAX_CLASSES; k += 1) {
        map.addLayer({
          id: capaTopo('ombra', k),
          type: 'fill',
          source: SOURCE_CONTORNS,
          layout: { visibility: 'none' },
          paint: {
            'fill-color': '#000000',
            'fill-opacity': k === 0 ? 0.45 : 0.32,
            'fill-translate': [OMBRA_CAPA_PX, OMBRA_CAPA_PX],
            'fill-translate-anchor': 'viewport',
          },
        });
        map.addLayer({
          id: capaTopo('pla', k),
          type: 'fill',
          source: SOURCE_CONTORNS,
          layout: { visibility: 'none' },
          paint: {
            'fill-color': TERRA_SENSE_DADA,
            'fill-opacity': 1,
            'fill-translate-anchor': 'viewport',
          },
        });
        map.addLayer({
          id: capaTopo('corba', k),
          type: 'line',
          source: SOURCE_CONTORNS,
          layout: { visibility: 'none', 'line-join': 'round' },
          paint: {
            'line-color': 'rgba(11, 15, 23, 0.35)',
            'line-width': 0.7,
            'line-translate-anchor': 'viewport',
          },
        });
      }

      map.addLayer({
        id: LAYER_CALOR,
        type: 'heatmap',
        source: SOURCE_CENTRES,
        layout: { visibility: 'none' },
        paint: { 'heatmap-opacity': 0.92 },
      });

      map.addLayer({
        id: LAYER_VORA,
        type: 'line',
        source: SOURCE_TERRITORIS,
        layout: { visibility: 'visible' },
        paint: { 'line-color': COLOR_VORA_NORMAL, 'line-width': 0.7, 'line-opacity': 0.75 },
      });

      map.addLayer({
        id: LAYER_HOVER,
        type: 'line',
        source: SOURCE_TERRITORIS,
        layout: { visibility: 'visible' },
        paint: { 'line-color': '#ffffff', 'line-width': 2.5, 'line-opacity': 0 },
      });

      // Requadre cartogràfic discret en línia discontínua per emmarcar les Illes Canàries aproximades
      map.addLayer({
        id: LAYER_MARC_CANARIES,
        type: 'line',
        source: SOURCE_MARC_CANARIES,
        layout: { visibility: 'none' },
        paint: {
          'line-color': COLOR_MARC_CANARIES,
          'line-width': 1.25,
          'line-opacity': 0.65,
          'line-dasharray': [5, 4],
        },
      });

      map.addLayer({
        id: LAYER_EXTRUSIO,
        type: 'fill-extrusion',
        source: SOURCE_TERRITORIS,
        filter: ['has', 'valor'],
        layout: { visibility: 'none' },
        paint: {
          'fill-extrusion-color': TERRA_SENSE_DADA,
          'fill-extrusion-height': 0,
          'fill-extrusion-base': 0,
          'fill-extrusion-opacity': 0.97,
          'fill-extrusion-vertical-gradient': true,
        },
      });

      aplicarEstatActual(map);
      provarEntrada();
    });

    const enMoure = (e: MapLayerMouseEvent) => {
      const feature = e.features?.[0];
      const props = feature?.properties as
        { nom?: string; valor?: number; codi?: string } | undefined;
      if (!props) return;

      const codi = typeof props.codi === 'string' ? props.codi : null;
      if (codi && codi !== hoveredIdRef.current) {
        if (hoveredIdRef.current !== null) {
          posarHover(map, hoveredIdRef.current, false);
        }
        hoveredIdRef.current = codi;
        posarHover(map, codi, true);
      }

      map.getCanvas().style.cursor = 'pointer';
      const { camp: curCamp, capa: curCapa } = estatRef.current;
      const valor =
        typeof props.valor === 'number'
          ? formatValor(props.valor, curCamp)
          : TEXTOS_MAPA.senseValor;
      const node = document.createElement('div');
      node.className = 'text-xs leading-snug';
      const nom = document.createElement('strong');
      nom.textContent = props.nom ?? props.codi ?? '';
      node.append(nom, document.createElement('br'), `${curCapa.etiqueta}: ${valor}`);
      popup.setLngLat(e.lngLat).setDOMContent(node).addTo(map);
    };

    const enSortir = () => {
      netejarHover(map);
    };

    map.on('mousemove', LAYER_FILL, enMoure);
    map.on('mouseleave', LAYER_FILL, enSortir);
    map.on('mousemove', LAYER_EXTRUSIO, enMoure);
    map.on('mouseleave', LAYER_EXTRUSIO, enSortir);
    map.on('mousemove', LAYER_BASE_3D, enMoure);
    map.on('mouseleave', LAYER_BASE_3D, enSortir);

    const observador = new ResizeObserver(() => {
      if (element.clientWidth > 0 && element.clientHeight > 0) {
        map.resize();
      }
    });
    observador.observe(element);
    onMapaRef.current?.(map);

    return () => {
      llenç.removeEventListener('contextmenu', enMenuContextual);
      llenç.removeEventListener('mousedown', enBaixar);
      window.removeEventListener('mousemove', enMoureParallaxi);
      window.removeEventListener('mouseup', enAixecar);
      onMapaRef.current?.(null);
      observador.disconnect();
      visor.disconnect();
      aturarCreixement(null, false);
      treureDestacats();
      popup.remove();
      map.remove();
      mapRef.current = null;
      popupRef.current = null;
      loadedRef.current = false;
      hoveredIdRef.current = null;
      lastDadesRef.current = null;
      lastCentresRef.current = null;
    };
    // Instància persistent: les actualitzacions de dades, mode, escala i càmera van en efectes separats.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Actualització de dades, escala, àmbit i capes sense destruir el mapa
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    aplicarEstatActual(map);
    // aplicarEstatActual llegeix sempre estatRef.current; els triggers explícits són aquestes props.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dades, dadesCentres, dadesContorns, ambit, mode, escala, palette, territoris]);

  // 3. Transició suau de càmera en alternar Normal / Relleu 3D / Calor conservant zoom i centre
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mode === prevModeRef.current) return;
    const prevMode = prevModeRef.current;
    prevModeRef.current = mode;
    netejarHover(map);

    entradaPendentRef.current = false;
    if (mode === 'extrusio') {
      map.easeTo({
        pitch: PITCH_EXTRUSIO,
        bearing: BEARING_EXTRUSIO,
        duration: 550,
      });
      if (loadedRef.current && !menysMoviment()) ferCreixer(map, CANVI_MODE_CREIXEMENT_MS, 120);
      else aturarCreixement(map, true);
    } else if (prevMode === 'extrusio') {
      aturarCreixement(map, true);
      map.easeTo({
        pitch: 0,
        bearing: 0,
        duration: 500,
      });
    }
    // ferCreixer i aturarCreixement només llegeixen refs: n'hi ha prou amb `mode`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // 4. Ordres explícites d'enquadrament (canvi d'àmbit o accessos ràpids d'Espanya)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !cameraCommand || cameraCommand.seq === lastCameraSeqRef.current) return;
    lastCameraSeqRef.current = cameraCommand.seq;

    map.resize();
    map.setMinZoom(minZoomPerAmbit(estatRef.current.ambit));
    map.fitBounds(cameraCommand.bounds, {
      padding: 16,
      duration: cameraCommand.animate === false ? 0 : 600,
      pitch: estatRef.current.mode === 'extrusio' ? PITCH_EXTRUSIO : 0,
      bearing: estatRef.current.mode === 'extrusio' ? BEARING_EXTRUSIO : 0,
    });
  }, [cameraCommand]);

  return (
    <div
      ref={contenidor}
      style={{ height, backgroundColor: FONS_MAPA }}
      className="vida-mapa w-full overflow-hidden"
      aria-label={capa.etiqueta}
    />
  );
}
