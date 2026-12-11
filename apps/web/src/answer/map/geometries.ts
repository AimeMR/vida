import { feature } from 'topojson-client';

// Geometries locals (ICGC, divisions administratives v2r2 1:1.000.000, simplificades amb mapshaper)
// a `public/geo/`. No és la API: són fitxers estàtics de la mateixa web, que funcionen sense xarxa.

export type Nivell = 'comarca' | 'municipi';

export interface PropietatsTerritori {
  codi: string;
  nom: string;
}

export interface Territori {
  type: 'Feature';
  properties: PropietatsTerritori;
  geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: unknown };
}

export interface Territoris {
  type: 'FeatureCollection';
  features: Territori[];
}

type Topologia = Parameters<typeof feature>[0];

const CAPA_TOPO: Record<Nivell, string> = { comarca: 'comarques', municipi: 'municipis' };
const cache = new Map<Nivell, Promise<Territoris>>();

async function descarregar(nivell: Nivell): Promise<Territoris> {
  const nom = CAPA_TOPO[nivell];
  const resposta = await fetch(`${import.meta.env.BASE_URL}geo/${nom}.topo.json`);
  if (!resposta.ok) throw new Error(`geo/${nom}.topo.json: ${resposta.status}`);
  const topo = (await resposta.json()) as Topologia;
  const objecte = topo.objects[nom];
  if (!objecte) throw new Error(`geo/${nom}.topo.json sense l'objecte ${nom}`);
  return feature(topo, objecte) as unknown as Territoris;
}

/** TopoJSON → GeoJSON del nivell, un sol cop per sessió. */
export function carregarTerritoris(nivell: Nivell): Promise<Territoris> {
  let promesa = cache.get(nivell);
  if (!promesa) {
    promesa = descarregar(nivell);
    promesa.catch(() => cache.delete(nivell));
    cache.set(nivell, promesa);
  }
  return promesa;
}

/** Centre del requadre del polígon (per al mapa de calor, docs/06). */
export function centreRequadre(t: Territori): [number, number] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const visita = (node: unknown): void => {
    if (!Array.isArray(node)) return;
    if (typeof node[0] === 'number' && typeof node[1] === 'number') {
      minX = Math.min(minX, node[0]);
      maxX = Math.max(maxX, node[0]);
      minY = Math.min(minY, node[1]);
      maxY = Math.max(maxY, node[1]);
      return;
    }
    for (const fill of node) visita(fill);
  };
  visita(t.geometry.coordinates);
  return [(minX + maxX) / 2, (minY + maxY) / 2];
}

/** Límits de Catalunya per encaixar la càmera. */
export const LIMITS_CATALUNYA: [[number, number], [number, number]] = [
  [0.15, 40.52],
  [3.33, 42.87],
];
