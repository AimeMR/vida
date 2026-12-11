import 'maplibre-gl/dist/maplibre-gl.css';

import maplibregl, {
  type ExpressionSpecification,
  type GeoJSONSourceSpecification,
  type Map as MapLibreMap,
  type MapLayerMouseEvent,
} from 'maplibre-gl';
import { useEffect, useRef } from 'react';

import type { Camp, CapaGeo, ModeMapa } from '@/api/types';
import { formatValor, type PaletteTokens } from '@/theme/format';
import { TEXTOS_MAPA } from '@/theme/textos/mapa';

import { type EscalaMapa, expressioColor } from './escala';
import { centreRequadre, LIMITS_CATALUNYA, type Territoris } from './geometries';

const ALTURA_MAX_M = 25000;

export interface MapaCapaProps {
  territoris: Territoris;
  capa: CapaGeo;
  camp: Camp | null;
  etiquetes: Record<string, string>;
  mode: Exclude<ModeMapa, 'comparativa'>;
  escala: EscalaMapa;
  palette: PaletteTokens;
  height: number;
  onMapa?: (map: MapLibreMap | null) => void;
}

function ambValors(territoris: Territoris, capa: CapaGeo, etiquetes: Record<string, string>) {
  return {
    type: 'FeatureCollection' as const,
    features: territoris.features.map((t) => {
      const valor = capa.valors[t.properties.codi];
      return {
        ...t,
        properties: {
          codi: t.properties.codi,
          nom: etiquetes[t.properties.codi] ?? t.properties.nom,
          ...(typeof valor === 'number' ? { valor } : {}),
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

export function MapaCapa({
  territoris,
  capa,
  camp,
  etiquetes,
  mode,
  escala,
  palette,
  height,
  onMapa,
}: MapaCapaProps) {
  const contenidor = useRef<HTMLDivElement>(null);
  const onMapaRef = useRef(onMapa);
  onMapaRef.current = onMapa;

  useEffect(() => {
    const element = contenidor.current;
    if (!element) return;

    const dades = ambValors(territoris, capa, etiquetes);
    const color = expressioColor(escala, palette.borderGrid) as ExpressionSpecification;

    const map = new maplibregl.Map({
      container: element,
      style: {
        version: 8,
        sources: {},
        layers: [{ id: 'fons', type: 'background', paint: { 'background-color': palette.canvas } }],
      },
      bounds: LIMITS_CATALUNYA,
      fitBoundsOptions: { padding: 12 },
      pitch: mode === 'extrusio' ? 50 : 0,
      attributionControl: false,
      canvasContextAttributes: { preserveDrawingBuffer: true },
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: mode === 'extrusio' }));

    map.on('load', () => {
      map.addSource('territoris', { type: 'geojson', data: dades } as GeoJSONSourceSpecification);

      if (mode === 'extrusio') {
        map.addLayer({
          id: 'territoris-ple',
          type: 'fill-extrusion',
          source: 'territoris',
          paint: {
            'fill-extrusion-color': color,
            'fill-extrusion-height': [
              'interpolate',
              ['linear'],
              ['coalesce', ['get', 'valor'], escala.min],
              escala.min,
              0,
              Math.max(escala.max, escala.min + 1),
              ALTURA_MAX_M,
            ],
            'fill-extrusion-opacity': 0.9,
          },
        });
      } else {
        map.addLayer({
          id: 'territoris-ple',
          type: 'fill',
          source: 'territoris',
          paint: {
            'fill-color': color,
            'fill-opacity': mode === 'calor' ? 0.15 : 0.9,
          },
        });
      }

      if (mode === 'calor') {
        map.addSource('centres', {
          type: 'geojson',
          data: centres(dades),
        } as GeoJSONSourceSpecification);
        const rampa = palette.choropleth;
        map.addLayer({
          id: 'calor',
          type: 'heatmap',
          source: 'centres',
          paint: {
            'heatmap-weight': [
              'interpolate',
              ['linear'],
              ['get', 'valor'],
              escala.min,
              0.05,
              Math.max(escala.max, escala.min + 1),
              1,
            ],
            'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 6, 14, 10, 40],
            'heatmap-intensity': 0.9,
            'heatmap-opacity': 0.85,
            'heatmap-color': [
              'interpolate',
              ['linear'],
              ['heatmap-density'],
              0,
              'rgba(0,0,0,0)',
              0.2,
              rampa[0] ?? '#fffde6',
              0.4,
              rampa[1] ?? '#ffe89e',
              0.6,
              rampa[2] ?? '#fde068',
              0.8,
              rampa[3] ?? '#f29b72',
              1,
              rampa[4] ?? '#5ac496',
            ],
          },
        });
      }

      map.addLayer({
        id: 'territoris-vora',
        type: 'line',
        source: 'territoris',
        paint: {
          'line-color': palette.textSecondary,
          'line-width': territoris.features.length > 100 ? 0.25 : 0.6,
          'line-opacity': 0.6,
        },
      });
    });

    const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 8 });
    const enMoure = (e: MapLayerMouseEvent) => {
      const props = e.features?.[0]?.properties as
        { nom?: string; valor?: number; codi?: string } | undefined;
      if (!props) return;
      map.getCanvas().style.cursor = 'pointer';
      const valor =
        typeof props.valor === 'number' ? formatValor(props.valor, camp) : TEXTOS_MAPA.senseValor;
      const node = document.createElement('div');
      node.className = 'text-xs';
      const nom = document.createElement('strong');
      nom.textContent = props.nom ?? props.codi ?? '';
      node.append(nom, document.createElement('br'), `${capa.etiqueta}: ${valor}`);
      popup.setLngLat(e.lngLat).setDOMContent(node).addTo(map);
    };
    const enSortir = () => {
      map.getCanvas().style.cursor = '';
      popup.remove();
    };
    map.on('mousemove', 'territoris-ple', enMoure);
    map.on('mouseleave', 'territoris-ple', enSortir);

    const observador = new ResizeObserver(() => map.resize());
    observador.observe(element);
    onMapaRef.current?.(map);

    return () => {
      onMapaRef.current?.(null);
      observador.disconnect();
      popup.remove();
      map.remove();
    };
  }, [territoris, capa, camp, etiquetes, mode, escala, palette]);

  return (
    <div
      ref={contenidor}
      style={{ height }}
      className="w-full overflow-hidden rounded-xl"
      aria-label={capa.etiqueta}
    />
  );
}
