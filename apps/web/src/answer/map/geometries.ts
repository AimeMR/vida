import { feature } from 'topojson-client';

import type { CapaGeo, Geo } from '@/api/types';

// Geometries locals 100 % offline a `public/geo/`:
// - Catalunya: ICGC divisions administratives (43 comarques, 947 municipis).
// - Espanya: IGN / INE (19 CC. AA., 52 províncies, 334 comarques, 8.131 municipis + 81 territoris
//   compartits), incloent Península, Illes Balears, Illes Canàries (aproximades per convenció
//   cartogràfica), Ceuta i Melilla.
// Totes les capes es carreguen sota demanda i queden en memòria per sessió.

// `provincia` i `ccaa` (A19): mapes d'Espanya amb `geo.ambit = 'espanya'`.
export type Nivell = 'comarca' | 'municipi' | 'provincia' | 'ccaa';
export type AmbitMapa = 'catalunya' | 'espanya';
export type AgregatEspanya = 'ccaa' | 'provincies' | 'comarques';
export type CapaGeografica =
  | 'catalunya_comarques'
  | 'catalunya_municipis'
  | 'espanya_ccaa'
  | 'espanya_provincies'
  | 'espanya_comarques'
  | 'espanya_municipis';
export type EnquadramentEspanya = 'estat' | 'peninsula' | 'canaries' | 'ceuta_melilla';
export type LimitsMapa = [[number, number], [number, number]];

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

export interface DeteccioTerritori {
  ambit: AmbitMapa;
  agregatEspanya: AgregatEspanya;
  esComarcaCatalanaExplicita: boolean;
}

type Topologia = Parameters<typeof feature>[0];

const FITXERS_TOPO: Record<CapaGeografica, { fitxer: string; objecte: string }> = {
  catalunya_comarques: { fitxer: 'comarques.topo.json', objecte: 'comarques' },
  catalunya_municipis: { fitxer: 'municipis.topo.json', objecte: 'municipis' },
  espanya_ccaa: { fitxer: 'espanya-ccaa.topo.json', objecte: 'ccaa' },
  espanya_provincies: { fitxer: 'espanya-provincies.topo.json', objecte: 'provincies' },
  espanya_comarques: { fitxer: 'espanya-comarques.topo.json', objecte: 'comarques' },
  espanya_municipis: { fitxer: 'espanya-municipis.topo.json', objecte: 'municipis' },
};

const PREFIXOS_PROVINCIA_CATALUNYA = new Set(['08', '17', '25', '43']);

/**
 * Translació cartogràfica constant aplicada a Illes Canàries sobre totes les capes d'Espanya
 * (`ccaa`, `provincies`, `comarques`, `municipis`) per situar l'arxipèlag al sud-oest de la
 * Península (zona golf de Cadis / sud de Portugal) sense solapar-se amb la Península ni Ceuta/Melilla.
 */
export const TRASLACIO_CANARIES = {
  dx: 7.1,
  dy: 5.9,
} as const;

/** Requadre cartogràfic discret (en coordenades traslladades) que emmarca Illes Canàries. */
export const REQUADRE_CANARIES: LimitsMapa = [
  [-11.35, 33.25],
  [-6.0, 35.6],
];

const ISO_CCAA_A_INE: Record<string, string> = {
  'ES-AN': '01',
  'ES-AR': '02',
  'ES-AS': '03',
  'ES-IB': '04',
  'ES-CN': '05',
  'ES-CB': '06',
  'ES-CL': '07',
  'ES-CM': '08',
  'ES-CT': '09',
  'ES-VC': '10',
  'ES-EX': '11',
  'ES-GA': '12',
  'ES-MD': '13',
  'ES-MC': '14',
  'ES-NC': '15',
  'ES-PV': '16',
  'ES-RI': '17',
  'ES-CE': '18',
  'ES-ML': '19',
};

const PARAULES_CCAA = [
  'andalucia',
  'andalusia',
  'aragon',
  'arago',
  'asturias',
  'asturies',
  'canarias',
  'canaries',
  'cantabria',
  'castilla y leon',
  'castella i lleo',
  'castilla-la mancha',
  'castella-la manxa',
  'comunidad de madrid',
  'comunitat de madrid',
  'comunitat valenciana',
  'comunidad valenciana',
  'extremadura',
  'galicia',
  'pais vasco',
  'pais basc',
  'euskadi',
  'region de murcia',
  'regio de murcia',
  'comunidad foral de navarra',
  'ciudad autonoma de ceuta',
  'ciudad autonoma de melilla',
  'cataluna/catalunya',
];

const PARAULES_ESPANYA = [
  ...PARAULES_CCAA,
  'madrid',
  'sevilla',
  'malaga',
  'valencia',
  'alicante',
  'alacant',
  'castellon',
  'castello',
  'zaragoza',
  'saragossa',
  'bizkaia',
  'vizcaya',
  'gipuzkoa',
  'guipuzcoa',
  'araba',
  'alava',
  'balears',
  'baleares',
  'mallorca',
  'menorca',
  'ibiza',
  'eivissa',
  'palmas',
  'gran canaria',
  'fuerteventura',
  'lanzarote',
  'tenerife',
  'la palma',
  'gomera',
  'hierro',
  'ceuta',
  'melilla',
  'murcia',
  'navarra',
  'rioja',
  'coruna',
  'pontevedra',
  'ourense',
  'lugo',
  'badajoz',
  'caceres',
  'toledo',
  'ciudad real',
  'albacete',
  'cuenca',
  'guadalajara',
  'valladolid',
  'burgos',
  'leon',
  'salamanca',
  'segovia',
  'soria',
  'avila',
  'palencia',
  'zamora',
  'cadiz',
  'cordoba',
  'granada',
  'almeria',
  'huelva',
  'jaen',
  'huesca',
  'teruel',
];

const cache = new Map<CapaGeografica, Promise<Territoris>>();

function normalitzarText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function resoldreCapaGeografica(
  ambit: AmbitMapa,
  nivell: Nivell,
  agregatEspanya: AgregatEspanya = 'provincies',
): CapaGeografica {
  // Nivells que només existeixen a la capa d'Espanya (A19). Amb àmbit Catalunya també: les 4
  // províncies catalanes hi tenen valor i la resta queda sense dada.
  if (nivell === 'provincia') return 'espanya_provincies';
  if (nivell === 'ccaa') return 'espanya_ccaa';
  if (ambit === 'catalunya') {
    return nivell === 'municipi' ? 'catalunya_municipis' : 'catalunya_comarques';
  }
  if (nivell === 'municipi') {
    return 'espanya_municipis';
  }
  if (agregatEspanya === 'ccaa') {
    return 'espanya_ccaa';
  }
  if (agregatEspanya === 'comarques') {
    return 'espanya_comarques';
  }
  return 'espanya_provincies';
}

/**
 * Detecta automàticament si les dades `geo` corresponen a Catalunya (Idescat: comarques de 2 dígits
 * `01..43` o municipis de 6 dígits) o a Espanya (INE: municipis de 5 dígits, comarques estatals de
 * 4 dígits `PPCC`, províncies `01..52`, CC. AA. `01..19` / `ES-XX` o codis fora del conjunt català).
 */
export function detectarTerritori(geo: Geo | null | undefined): DeteccioTerritori {
  if (!geo) {
    return { ambit: 'catalunya', agregatEspanya: 'provincies', esComarcaCatalanaExplicita: false };
  }

  // A19: si el backend diu l'àmbit (`geo.ambit`), mana; la detecció per codis queda per als
  // mapes que no el porten. (`in`: el camp és opcional i nou al contracte.)
  const ambitGeo = 'ambit' in geo ? geo.ambit : undefined;
  if (ambitGeo === 'espanya' || ambitGeo === 'catalunya') {
    const nivellGeo: string = geo.nivell;
    return {
      ambit: ambitGeo,
      agregatEspanya:
        nivellGeo === 'ccaa' ? 'ccaa' : nivellGeo === 'comarca' ? 'comarques' : 'provincies',
      esComarcaCatalanaExplicita: ambitGeo === 'catalunya' && nivellGeo === 'comarca',
    };
  }

  const camp = normalitzarText(geo.camp_codi ?? '');
  const codis = Array.from(
    new Set(
      geo.capes.flatMap((capa) =>
        Object.keys(capa.valors)
          .map((codi) => codi.trim())
          .filter(Boolean),
      ),
    ),
  );
  const etiquetesNorm = Object.values(geo.etiquetes ?? {}).map(normalitzarText);

  const esCampCcaa = /ccaa|comunitat|autonom|(^|_)ca($|_)/.test(camp);
  const esCampProvincia = /prov|cpro/.test(camp);
  const esCampEspanya = /espanya|estat|cod_?ine|ine_?5|comagr/.test(camp);
  const esCampComarca = camp.includes('comarca') || camp.includes('comagr');

  const teIsoEspanya = codis.some((c) => c.toUpperCase() in ISO_CCAA_A_INE);
  const teEtiquetaCcaa = etiquetesNorm.some((e) => PARAULES_CCAA.some((p) => e.includes(p)));
  const teEtiquetaEspanya = etiquetesNorm.some((e) => PARAULES_ESPANYA.some((p) => e.includes(p)));

  // Codis comarcals estatals de 4 dígits (PPCC, p. ex. 0101..5201) → Espanya · Comarques
  const teCodi4 = codis.some((c) => /^\d{4}$/.test(c));
  if (teCodi4) {
    return { ambit: 'espanya', agregatEspanya: 'comarques', esComarcaCatalanaExplicita: false };
  }

  const agregatEspanya: AgregatEspanya =
    esCampCcaa || teIsoEspanya || (!esCampProvincia && !esCampComarca && teEtiquetaCcaa)
      ? 'ccaa'
      : esCampComarca && (esCampEspanya || teEtiquetaEspanya)
        ? 'comarques'
        : 'provincies';

  if (esCampCcaa || esCampProvincia || esCampEspanya || teIsoEspanya) {
    return { ambit: 'espanya', agregatEspanya, esComarcaCatalanaExplicita: false };
  }

  // Codis municipals INE de 5 dígits → Espanya
  const teCodi5 = codis.some((c) => /^\d{5}$/.test(c));
  if (teCodi5) {
    return { ambit: 'espanya', agregatEspanya, esComarcaCatalanaExplicita: false };
  }

  // Codis municipals de 6 dígits: Idescat català comença per 08, 17, 25 o 43
  const codis6 = codis.filter((c) => /^\d{6}$/.test(c));
  if (codis6.length > 0) {
    const foraCatalunya = codis6.some((c) => !PREFIXOS_PROVINCIA_CATALUNYA.has(c.slice(0, 2)));
    return {
      ambit: foraCatalunya ? 'espanya' : 'catalunya',
      agregatEspanya,
      esComarcaCatalanaExplicita: false,
    };
  }

  // Codis agregats de 1–2 dígits: Catalunya només té 43 comarques (01..43)
  const codis2 = codis.filter((c) => /^\d{1,2}$/.test(c));
  if (codis2.length > 0) {
    const foraRangComarca = codis2.some((c) => {
      const num = Number.parseInt(c, 10);
      return num < 1 || num > 43;
    });
    if (foraRangComarca || (!esCampComarca && teEtiquetaEspanya)) {
      return { ambit: 'espanya', agregatEspanya, esComarcaCatalanaExplicita: false };
    }
    return {
      ambit: 'catalunya',
      agregatEspanya,
      esComarcaCatalanaExplicita: esCampComarca,
    };
  }

  if (teEtiquetaEspanya) {
    return { ambit: 'espanya', agregatEspanya, esComarcaCatalanaExplicita: false };
  }

  return {
    ambit: 'catalunya',
    agregatEspanya,
    esComarcaCatalanaExplicita: esCampComarca && geo.nivell === 'comarca',
  };
}

export function detectarAmbit(geo: Geo | null | undefined): AmbitMapa {
  return detectarTerritori(geo).ambit;
}

export interface ValorsNormalitzats {
  valorDe: (codiTerritori: string) => number | undefined;
  etiquetaDe: (codiTerritori: string, nomPerDefecte: string) => string;
}

/**
 * Normalitza la cerca de codis entre la capa de dades i la geometria activa, admetent equivalència
 * entre codis municipals Idescat (6 dígits) i INE (5 dígits), entre comarques estatals (`PPCC`) i
 * catalanes (`01..43`), i evitant encreuar codis de comarques catalanes (01..43) sobre províncies
 * o CC. AA. espanyoles quan l'usuari canvia manualment d'àmbit.
 */
export function crearIndexValors(
  capa: CapaGeo,
  etiquetes: Record<string, string>,
  capaGeografica: CapaGeografica,
  evitarEncreuamentComarca: boolean,
  permetreComarcaCatalanaEnEspanya = false,
): ValorsNormalitzats {
  if (evitarEncreuamentComarca) {
    return {
      valorDe: () => undefined,
      etiquetaDe: (_codi, nomPerDefecte) => nomPerDefecte,
    };
  }

  const valorsIndex = new Map<string, number>();
  const etiquetesIndex = new Map<string, string>();

  const registrarClau = (clauOriginal: string, clauNormalitzada: string) => {
    const valor = capa.valors[clauOriginal];
    if (typeof valor === 'number' && Number.isFinite(valor) && !valorsIndex.has(clauNormalitzada)) {
      valorsIndex.set(clauNormalitzada, valor);
    }
    const etiqueta = etiquetes[clauOriginal];
    if (etiqueta && !etiquetesIndex.has(clauNormalitzada)) {
      etiquetesIndex.set(clauNormalitzada, etiqueta);
    }
  };

  const totesLesClaus = new Set([...Object.keys(capa.valors), ...Object.keys(etiquetes)]);
  for (const clauOriginal of totesLesClaus) {
    const neta = clauOriginal.trim();
    if (!neta) continue;

    registrarClau(clauOriginal, neta);

    if (capaGeografica === 'espanya_ccaa') {
      const iso = ISO_CCAA_A_INE[neta.toUpperCase()];
      if (iso) registrarClau(clauOriginal, iso);
      if (/^\d{1,2}$/.test(neta)) registrarClau(clauOriginal, neta.padStart(2, '0'));
    } else if (capaGeografica === 'espanya_provincies') {
      if (/^\d{1,2}$/.test(neta)) registrarClau(clauOriginal, neta.padStart(2, '0'));
    } else if (capaGeografica === 'catalunya_comarques') {
      if (/^\d{1,2}$/.test(neta)) {
        registrarClau(clauOriginal, neta.padStart(2, '0'));
      } else if (/^\d{4}$/.test(neta) && PREFIXOS_PROVINCIA_CATALUNYA.has(neta.slice(0, 2))) {
        // Equivalent català (01..43) d'una comarca catalana dins el codi estatal de 4 dígits
        const com2 = neta.slice(2);
        const num = Number.parseInt(com2, 10);
        if (num >= 1 && num <= 43) {
          registrarClau(clauOriginal, com2);
        }
      }
    } else if (capaGeografica === 'espanya_comarques') {
      if (/^\d{3,4}$/.test(neta)) {
        registrarClau(clauOriginal, neta.padStart(4, '0'));
      } else if (permetreComarcaCatalanaEnEspanya && /^\d{1,2}$/.test(neta)) {
        registrarClau(clauOriginal, `cat:${neta.padStart(2, '0')}`);
      }
    } else if (capaGeografica === 'espanya_municipis') {
      if (/^\d{4,5}$/.test(neta)) {
        registrarClau(clauOriginal, neta.padStart(5, '0'));
      } else if (/^\d{6}$/.test(neta) && PREFIXOS_PROVINCIA_CATALUNYA.has(neta.slice(0, 2))) {
        // Equivalent INE de 5 dígits d'un codi municipal Idescat de 6 dígits
        registrarClau(clauOriginal, neta.slice(0, 5));
      }
    } else if (capaGeografica === 'catalunya_municipis') {
      if (/^\d{6}$/.test(neta)) {
        registrarClau(clauOriginal, neta);
      } else if (/^\d{5}$/.test(neta) && PREFIXOS_PROVINCIA_CATALUNYA.has(neta.slice(0, 2))) {
        registrarClau(clauOriginal, neta);
      }
    }
  }

  return {
    valorDe: (codiTerritori) => {
      const directe = valorsIndex.get(codiTerritori);
      if (directe !== undefined) return directe;
      if (capaGeografica === 'catalunya_municipis' && codiTerritori.length === 6) {
        return valorsIndex.get(codiTerritori.slice(0, 5));
      }
      if (
        capaGeografica === 'espanya_comarques' &&
        permetreComarcaCatalanaEnEspanya &&
        codiTerritori.length === 4 &&
        PREFIXOS_PROVINCIA_CATALUNYA.has(codiTerritori.slice(0, 2))
      ) {
        return valorsIndex.get(`cat:${codiTerritori.slice(2)}`);
      }
      return undefined;
    },
    etiquetaDe: (codiTerritori, nomPerDefecte) => {
      const directa = etiquetesIndex.get(codiTerritori);
      if (directa) return directa;
      if (capaGeografica === 'catalunya_municipis' && codiTerritori.length === 6) {
        const perIne5 = etiquetesIndex.get(codiTerritori.slice(0, 5));
        if (perIne5) return perIne5;
      }
      if (
        capaGeografica === 'espanya_comarques' &&
        permetreComarcaCatalanaEnEspanya &&
        codiTerritori.length === 4 &&
        PREFIXOS_PROVINCIA_CATALUNYA.has(codiTerritori.slice(0, 2))
      ) {
        const perCat = etiquetesIndex.get(`cat:${codiTerritori.slice(2)}`);
        if (perCat) return perCat;
      }
      return nomPerDefecte;
    },
  };
}

function requadreGeometria(coords: unknown): [number, number, number, number] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const visita = (node: unknown): void => {
    if (!Array.isArray(node)) return;
    if (typeof node[0] === 'number' && typeof node[1] === 'number') {
      if (node[0] < minX) minX = node[0];
      if (node[0] > maxX) maxX = node[0];
      if (node[1] < minY) minY = node[1];
      if (node[1] > maxY) maxY = node[1];
      return;
    }
    for (const fill of node) visita(fill);
  };
  visita(coords);
  return [minX, minY, maxX, maxY];
}

function traslladarCoordenades(node: unknown, dx: number, dy: number): unknown {
  if (!Array.isArray(node)) return node;
  if (typeof node[0] === 'number' && typeof node[1] === 'number') {
    return [Number((node[0] + dx).toFixed(6)), Number((node[1] + dy).toFixed(6))];
  }
  return node.map((fill) => traslladarCoordenades(fill, dx, dy));
}

function esFeatureCanaries(territori: Territori, capa: CapaGeografica): boolean {
  const codi = territori.properties.codi;
  if (capa === 'espanya_ccaa' && codi === '05') return true;
  if (
    (capa === 'espanya_provincies' ||
      capa === 'espanya_comarques' ||
      capa === 'espanya_municipis') &&
    (codi.startsWith('35') || codi.startsWith('38'))
  ) {
    return true;
  }
  const [, , maxX, maxY] = requadreGeometria(territori.geometry.coordinates);
  return Number.isFinite(maxX) && maxX < -11.5 && maxY < 31.0;
}

function aplicarTraslacioCanaries(territoris: Territoris, capa: CapaGeografica): Territoris {
  if (!capa.startsWith('espanya_')) return territoris;
  const { dx, dy } = TRASLACIO_CANARIES;
  return {
    type: 'FeatureCollection',
    features: territoris.features.map((t) => {
      if (!esFeatureCanaries(t, capa)) return t;
      return {
        ...t,
        geometry: {
          ...t.geometry,
          coordinates: traslladarCoordenades(t.geometry.coordinates, dx, dy),
        },
      };
    }),
  };
}

async function descarregarCapa(capa: CapaGeografica): Promise<Territoris> {
  const { fitxer, objecte } = FITXERS_TOPO[capa];
  const resposta = await fetch(`${import.meta.env.BASE_URL}geo/${fitxer}`);
  if (!resposta.ok) throw new Error(`geo/${fitxer}: ${resposta.status}`);
  const contentType = resposta.headers.get('content-type') ?? '';
  if (contentType.includes('text/html')) {
    throw new Error(`geo/${fitxer}: resposta HTML inesperada`);
  }
  const topo = (await resposta.json()) as Topologia;
  const geomObj = topo.objects[objecte];
  if (!geomObj) throw new Error(`geo/${fitxer} sense l'objecte ${objecte}`);
  const geojson = feature(topo, geomObj) as unknown as Territoris;
  return aplicarTraslacioCanaries(geojson, capa);
}

/** TopoJSON → GeoJSON de qualsevol capa (Catalunya o Espanya), sota demanda i en memòria. */
export function carregarCapaGeografica(capa: CapaGeografica): Promise<Territoris> {
  let promesa = cache.get(capa);
  if (!promesa) {
    promesa = descarregarCapa(capa);
    promesa.catch(() => cache.delete(capa));
    cache.set(capa, promesa);
  }
  return promesa;
}

/** Compatibilitat amb la signatura P11: carrega territoris per nivell i àmbit opcional. */
export function carregarTerritoris(
  nivell: Nivell,
  ambit: AmbitMapa = 'catalunya',
  agregatEspanya: AgregatEspanya = 'provincies',
): Promise<Territoris> {
  return carregarCapaGeografica(resoldreCapaGeografica(ambit, nivell, agregatEspanya));
}

/** Centre del requadre del polígon (per al mapa de calor, docs/06). */
export function centreRequadre(t: Territori): [number, number] {
  const [minX, minY, maxX, maxY] = requadreGeometria(t.geometry.coordinates);
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return [0, 0];
  return [(minX + maxX) / 2, (minY + maxY) / 2];
}

/** Límits de Catalunya per encaixar la càmera. */
export const LIMITS_CATALUNYA: LimitsMapa = [
  [0.15, 40.52],
  [3.33, 42.87],
];

/**
 * Límits d'Espanya completa amb Illes Canàries aproximades per convenció cartogràfica
 * (Península, Illes Balears, Illes Canàries, Ceuta i Melilla).
 */
export const LIMITS_ESPANYA: LimitsMapa = [
  [-11.55, 33.1],
  [4.5, 43.95],
];

/** Enquadraments ràpids de càmera dins l'àmbit Espanya (amb Canàries ja traslladades). */
export const ENQUADRAMENTS_ESPANYA: Record<EnquadramentEspanya, LimitsMapa> = {
  estat: LIMITS_ESPANYA,
  peninsula: [
    [-9.4, 35.85],
    [4.4, 43.85],
  ],
  canaries: [
    [-11.3, 33.3],
    [-6.05, 35.55],
  ],
  ceuta_melilla: [
    [-5.5, 35.18],
    [-2.85, 35.98],
  ],
};

export function limitsPerAmbit(
  ambit: AmbitMapa,
  enquadrament: EnquadramentEspanya = 'estat',
): LimitsMapa {
  return ambit === 'espanya' ? ENQUADRAMENTS_ESPANYA[enquadrament] : LIMITS_CATALUNYA;
}
