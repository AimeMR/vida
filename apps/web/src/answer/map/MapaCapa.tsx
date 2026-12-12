import 'maplibre-gl/dist/maplibre-gl.css';

import maplibregl, {
  type ExpressionSpecification,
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
  expressioNivellQuantil,
  FONS_MAR_BLAU_MARI,
  FONS_MAR_FOSC,
  RAMPA_MAPA_CALOR,
  TERRA_CALOR,
  TERRA_SENSE_DADA,
  TERRA_SENSE_DADA_FOSC,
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

const MAX_ZOOM = 15;
const PITCH_EXTRUSIO = 58;
const BEARING_EXTRUSIO = -22;

const LAYER_BASE_3D = 'territoris-base-3d';
const LAYER_OMBRA = 'territoris-ombra';
const LAYER_FILL = 'territoris-fill';
const LAYER_CALOR = 'calor';
const LAYER_VORA = 'territoris-vora';
const LAYER_HOVER = 'territoris-hover';
const LAYER_MARC_CANARIES = 'marc-canaries';
const LAYER_EXTRUSIO = 'territoris-extrusio';
const SOURCE_TERRITORIS = 'territoris';
const SOURCE_CENTRES = 'centres';
const SOURCE_MARC_CANARIES = 'marc-canaries-src';

const COLOR_VORA_NORMAL = '#1e293b';
const COLOR_VORA_CALOR = '#7c96b8';
const COLOR_OMBRA_3D = '#040c1a';
const COLOR_MARC_CANARIES = '#93c5fd';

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
  esFosc?: boolean;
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

/**
 * Altura 3D escalada per quantils, àmbit (Catalunya vs Espanya) i zoom, amb una micro-variació
 * determinista per `codi` (±3 %) perquè dos prismes contigus amb valors gairebé idèntics
 * generin una aresta lateral sombreada llegible.
 */
function expressioAlturaExtrusio(escala: EscalaMapa, ambit: AmbitMapa): ExpressionSpecification {
  const valorNorm = expressioNivellQuantil(escala, 0.16);
  const modulacioMicro = ['+', 1, ['*', ['coalesce', ['get', 'contrast_codi'], 0], 0.9]];
  const alturaRelativa = ['*', valorNorm, modulacioMicro];

  const parades: Array<[number, number]> =
    ambit === 'espanya'
      ? [
          [4, 210_000],
          [6, 105_000],
          [8, 36_000],
          [10, 11_500],
          [12, 3_600],
          [15, 780],
        ]
      : [
          [5, 95_000],
          [7, 38_000],
          [9, 14_000],
          [11, 5_000],
          [13, 1_600],
          [15, 550],
        ];

  const expr: unknown[] = ['interpolate', ['linear'], ['zoom']];
  for (const [zoom, alturaMax] of parades) {
    expr.push(zoom, ['*', alturaRelativa, alturaMax]);
  }
  return expr as ExpressionSpecification;
}

function expressioPesCalor(escala: EscalaMapa): ExpressionSpecification {
  return expressioNivellQuantil(escala, 0.32) as ExpressionSpecification;
}

function expressioRadiCalor(pocsPunts: boolean): ExpressionSpecification {
  return (
    pocsPunts
      ? ['interpolate', ['linear'], ['zoom'], 4, 24, 6, 36, 8, 52, 10, 74, 12, 104, 15, 140]
      : ['interpolate', ['linear'], ['zoom'], 4, 10, 6, 16, 8, 26, 10, 40, 12, 60, 15, 88]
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
    return moltsTerritoris ? 0.36 : 0.72;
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
    boto.style.color = 'var(--text-primary)';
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
  esFosc = false,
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

  const estatRef = useRef({
    territoris,
    dades,
    dadesCentres,
    ambit,
    capa,
    camp,
    mode,
    escala,
    palette,
    esFosc,
    cameraCommand,
  });
  estatRef.current = {
    territoris,
    dades,
    dadesCentres,
    ambit,
    capa,
    camp,
    mode,
    escala,
    palette,
    esFosc,
    cameraCommand,
  };

  const netejarHover = (map: MapLibreMap) => {
    if (hoveredIdRef.current !== null && map.getSource(SOURCE_TERRITORIS)) {
      map.setFeatureState(
        { source: SOURCE_TERRITORIS, id: hoveredIdRef.current },
        { hover: false },
      );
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
      ambit: curAmbit,
      mode: curMode,
      escala: curEscala,
      esFosc: curEsFosc,
    } = estatRef.current;

    const fonsMar = curEsFosc ? FONS_MAR_FOSC : FONS_MAR_BLAU_MARI;
    const terraSenseDada = curEsFosc ? TERRA_SENSE_DADA_FOSC : TERRA_SENSE_DADA;

    map.setPaintProperty('fons', 'background-color', fonsMar);
    map.setMinZoom(minZoomPerAmbit(curAmbit));

    const fontTerritoris = map.getSource(SOURCE_TERRITORIS) as GeoJSONSource | undefined;
    if (fontTerritoris && lastDadesRef.current !== curDades) {
      netejarHover(map);
      fontTerritoris.setData(curDades as unknown as GeoJSON.GeoJSON);
      lastDadesRef.current = curDades;
    }

    const fontCentres = map.getSource(SOURCE_CENTRES) as GeoJSONSource | undefined;
    if (fontCentres && curMode === 'calor' && curCentres && lastCentresRef.current !== curCentres) {
      fontCentres.setData(curCentres as unknown as GeoJSON.GeoJSON);
      lastCentresRef.current = curCentres;
    }

    const colorCoropleta = expressioColor(curEscala, terraSenseDada) as ExpressionSpecification;
    const colorDegradat = expressioColorDegradat(
      curEscala,
      terraSenseDada,
    ) as ExpressionSpecification;
    const moltsTerritoris = curTerritoris.features.length > 500;
    const pocsPuntsCalor = (curCentres?.features.length ?? curTerritoris.features.length) <= 80;

    // Visibilitats per mode (sense recrear ni destruir capes ni el mapa)
    map.setLayoutProperty(LAYER_BASE_3D, 'visibility', curMode === 'extrusio' ? 'visible' : 'none');
    map.setLayoutProperty(LAYER_OMBRA, 'visibility', curMode === 'extrusio' ? 'visible' : 'none');
    map.setLayoutProperty(LAYER_FILL, 'visibility', curMode === 'extrusio' ? 'none' : 'visible');
    map.setLayoutProperty(
      LAYER_EXTRUSIO,
      'visibility',
      curMode === 'extrusio' ? 'visible' : 'none',
    );
    map.setLayoutProperty(LAYER_CALOR, 'visibility', curMode === 'calor' ? 'visible' : 'none');
    map.setLayoutProperty(LAYER_VORA, 'visibility', 'visible');
    map.setLayoutProperty(LAYER_HOVER, 'visibility', curMode === 'extrusio' ? 'none' : 'visible');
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
    map.setPaintProperty(LAYER_BASE_3D, 'fill-color', terraSenseDada);
    map.setPaintProperty(LAYER_BASE_3D, 'fill-opacity', 0.96);
    map.setPaintProperty(LAYER_OMBRA, 'fill-color', COLOR_OMBRA_3D);
    map.setPaintProperty(LAYER_OMBRA, 'fill-opacity', 0.54);
    map.setPaintProperty(LAYER_OMBRA, 'fill-translate', [8, 10]);

    map.setPaintProperty(LAYER_EXTRUSIO, 'fill-extrusion-color', [
      'case',
      ['boolean', ['feature-state', 'hover'], false],
      '#ffffff',
      colorDegradat,
    ] as ExpressionSpecification);
    map.setPaintProperty(
      LAYER_EXTRUSIO,
      'fill-extrusion-height',
      expressioAlturaExtrusio(curEscala, curAmbit),
    );
    map.setPaintProperty(LAYER_EXTRUSIO, 'fill-extrusion-base', 0);
    map.setPaintProperty(LAYER_EXTRUSIO, 'fill-extrusion-opacity', 0.97);
    map.setPaintProperty(LAYER_EXTRUSIO, 'fill-extrusion-vertical-gradient', true);

    // Mapa de calor: punts tèrmics de groc clar a vermell fort (zoom 4..15)
    map.setPaintProperty(LAYER_CALOR, 'heatmap-weight', expressioPesCalor(curEscala));
    map.setPaintProperty(LAYER_CALOR, 'heatmap-radius', expressioRadiCalor(pocsPuntsCalor));
    map.setPaintProperty(
      LAYER_CALOR,
      'heatmap-intensity',
      expressioIntensitatCalor(pocsPuntsCalor),
    );
    map.setPaintProperty(LAYER_CALOR, 'heatmap-opacity', 0.92);
    map.setPaintProperty(LAYER_CALOR, 'heatmap-color', [
      'interpolate',
      ['linear'],
      ['heatmap-density'],
      0,
      'rgba(254, 240, 138, 0)',
      0.12,
      RAMPA_MAPA_CALOR[0] ?? '#fef08a',
      0.34,
      RAMPA_MAPA_CALOR[1] ?? '#facc15',
      0.56,
      RAMPA_MAPA_CALOR[2] ?? '#fb923c',
      0.78,
      RAMPA_MAPA_CALOR[3] ?? '#ef4444',
      1,
      RAMPA_MAPA_CALOR[4] ?? '#991b1b',
    ]);

    // Contorns vectorials interpolats per zoom (no empasten els 8.131 municipis a zoom baix)
    map.setPaintProperty(
      LAYER_VORA,
      'line-color',
      curMode === 'calor' ? COLOR_VORA_CALOR : COLOR_VORA_NORMAL,
    );
    map.setPaintProperty(LAYER_VORA, 'line-width', expressioGruixVora(moltsTerritoris));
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
  };

  // 1. Creació única de la instància MapLibre (mai es destrueix en canviar de mode ni d'àmbit)
  useEffect(() => {
    const element = contenidor.current;
    if (!element) return;

    const inicial = estatRef.current;
    const limitsInicials = inicial.cameraCommand?.bounds ?? limitsPerAmbit(inicial.ambit, 'estat');
    const dpr = typeof window !== 'undefined' ? Math.max(1, window.devicePixelRatio || 1) : 1;

    const map = new maplibregl.Map({
      container: element,
      style: {
        version: 8,
        // Llum lateral obliqua calibrada perquè les cares verticals de prismes veïns contrastin en 3D
        light: {
          anchor: 'viewport',
          color: '#fff6e5',
          intensity: 0.78,
          position: [1.6, 132, 54],
        },
        sources: {},
        layers: [
          {
            id: 'fons',
            type: 'background',
            paint: { 'background-color': FONS_MAR_BLAU_MARI },
          },
        ],
      },
      bounds: limitsInicials,
      fitBoundsOptions: { padding: 16 },
      minZoom: minZoomPerAmbit(inicial.ambit),
      maxZoom: MAX_ZOOM,
      pitch: inicial.mode === 'extrusio' ? PITCH_EXTRUSIO : 0,
      bearing: inicial.mode === 'extrusio' ? BEARING_EXTRUSIO : 0,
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
      'top-right',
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
        onReenquadraRef.current?.();
      }),
      'top-right',
    );

    const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10 });
    mapRef.current = map;
    popupRef.current = popup;
    loadedRef.current = false;
    lastDadesRef.current = null;
    lastCentresRef.current = null;
    hoveredIdRef.current = null;

    map.on('load', () => {
      loadedRef.current = true;

      map.addSource(SOURCE_TERRITORIS, {
        type: 'geojson',
        data: EMPTY_FC,
        promoteId: 'codi',
      } as GeoJSONSourceSpecification);
      map.addSource(SOURCE_CENTRES, {
        type: 'geojson',
        data: EMPTY_FC,
      } as GeoJSONSourceSpecification);
      map.addSource(SOURCE_MARC_CANARIES, {
        type: 'geojson',
        data: MARC_CANARIES_FC,
      } as GeoJSONSourceSpecification);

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
    });

    const enMoure = (e: MapLayerMouseEvent) => {
      const feature = e.features?.[0];
      const props = feature?.properties as
        { nom?: string; valor?: number; codi?: string } | undefined;
      if (!props) return;

      const codi = typeof props.codi === 'string' ? props.codi : null;
      if (codi && codi !== hoveredIdRef.current) {
        if (hoveredIdRef.current !== null) {
          map.setFeatureState(
            { source: SOURCE_TERRITORIS, id: hoveredIdRef.current },
            { hover: false },
          );
        }
        hoveredIdRef.current = codi;
        map.setFeatureState({ source: SOURCE_TERRITORIS, id: codi }, { hover: true });
      }

      map.getCanvas().style.cursor = 'pointer';
      const { camp: curCamp, capa: curCapa } = estatRef.current;
      const valor =
        typeof props.valor === 'number'
          ? formatValor(props.valor, curCamp)
          : TEXTOS_MAPA.senseValor;
      const node = document.createElement('div');
      node.className = 'text-xs leading-snug text-[var(--text-primary)]';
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
      onMapaRef.current?.(null);
      observador.disconnect();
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
  }, [dades, dadesCentres, ambit, mode, escala, palette, esFosc, territoris]);

  // 3. Transició suau de càmera en alternar Normal / Relleu 3D / Calor conservant zoom i centre
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mode === prevModeRef.current) return;
    const prevMode = prevModeRef.current;
    prevModeRef.current = mode;
    netejarHover(map);

    if (mode === 'extrusio') {
      map.easeTo({
        pitch: PITCH_EXTRUSIO,
        bearing: BEARING_EXTRUSIO,
        duration: 550,
      });
    } else if (prevMode === 'extrusio') {
      map.easeTo({
        pitch: 0,
        bearing: 0,
        duration: 500,
      });
    }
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
      style={{ height, backgroundColor: esFosc ? FONS_MAR_FOSC : FONS_MAR_BLAU_MARI }}
      className="w-full overflow-hidden rounded-xl border border-[var(--border-subtle)]"
      aria-label={capa.etiqueta}
    />
  );
}
