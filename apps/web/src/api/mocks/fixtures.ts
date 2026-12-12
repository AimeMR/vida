import conversesRaw from '../../../../../packages/contracts/fixtures/converses.json';
import eventsVeuRaw from '../../../../../packages/contracts/fixtures/events_veu.sse?raw';
import frasesPontRaw from '../../../../../packages/contracts/fixtures/frases_pont.json';
import respostaAclarimentRaw from '../../../../../packages/contracts/fixtures/resposta_aclariment.json';
import respostaAclarimentNivellsRaw from '../../../../../packages/contracts/fixtures/resposta_aclariment_nivells.json';
import respostaBarresRaw from '../../../../../packages/contracts/fixtures/resposta_barres.json';
import respostaBloquejadaRaw from '../../../../../packages/contracts/fixtures/resposta_bloquejada.json';
import respostaComprovacioRaw from '../../../../../packages/contracts/fixtures/resposta_comprovacio.json';
import respostaComprovacioCertRaw from '../../../../../packages/contracts/fixtures/resposta_comprovacio_cert.json';
import respostaPerNivellRaw from '../../../../../packages/contracts/fixtures/resposta_per_nivell.json';

import type {
  ConsultaBloquejada,
  ConversaResum,
  Font,
  FrasePont,
  ModeConsulta,
  Resposta,
  Salut,
  SeleccioNivells,
  TipusGrafic,
  VistaNivell,
} from '../types';
import {
  FIXTURE_RESPOSTA_AREA,
  FIXTURE_RESPOSTA_BARRES_AGRUPADES,
  FIXTURE_RESPOSTA_BOMBOLLA,
  FIXTURE_RESPOSTA_CAIXA,
  FIXTURE_RESPOSTA_DENDROGRAMA,
  FIXTURE_RESPOSTA_DISPERSIO,
  FIXTURE_RESPOSTA_KPI,
  FIXTURE_RESPOSTA_MARIMEKKO,
  FIXTURE_RESPOSTA_PASTIS,
  FIXTURE_RESPOSTA_TAULA,
  FIXTURE_RESPOSTA_TREEMAP,
} from './chartFixtures';
import { FIXTURE_RESPOSTA_DISPAR_BY_TIPUS } from './disparateChartFixtures';
import {
  FIXTURE_DISPAR_MAPA_CATALUNYA_COMARQUES,
  FIXTURE_DISPAR_MAPA_ESPANYA_COMARQUES,
  FIXTURE_DISPAR_MAPA_ESPANYA_MUNICIPIS,
  FIXTURE_DISPAR_MAPA_ESPANYA_PROVINCIES,
  FIXTURE_MAPA_CATALUNYA_COMARQUES,
  FIXTURE_MAPA_CATALUNYA_MUNICIPIS,
  FIXTURE_MAPA_ESPANYA_CCAA,
  FIXTURE_MAPA_ESPANYA_COMARQUES,
  FIXTURE_MAPA_ESPANYA_PROVINCIES,
} from './mapFixtures';

export type MockFixtureVariant = 'equilibrat' | 'dispar';

export const FIXTURE_EVENTS_VEU_SSE: string = eventsVeuRaw;
export const FIXTURE_CONVERSES: ConversaResum[] = conversesRaw as unknown as ConversaResum[];
export const FIXTURE_FRASES_PONT: FrasePont[] = frasesPontRaw as unknown as FrasePont[];
export const FIXTURE_RESPOSTA_BARRES: Resposta = respostaBarresRaw as unknown as Resposta;
export const FIXTURE_RESPOSTA_MAPA: Resposta = FIXTURE_MAPA_CATALUNYA_COMARQUES;
export const FIXTURE_RESPOSTA_ACLARIMENT: Resposta = respostaAclarimentRaw as unknown as Resposta;
export const FIXTURE_RESPOSTA_ACLARIMENT_NIVELLS: Resposta =
  respostaAclarimentNivellsRaw as unknown as Resposta;
export const FIXTURE_RESPOSTA_PER_NIVELL: Resposta = respostaPerNivellRaw as unknown as Resposta;
export const FIXTURE_RESPOSTA_BLOQUEJADA: Resposta = respostaBloquejadaRaw as unknown as Resposta;
/** Modo comprobador (A29): `fals` con KPI y `cert` con barras. */
export const FIXTURE_RESPOSTA_COMPROVACIO: Resposta = respostaComprovacioRaw as unknown as Resposta;
export const FIXTURE_RESPOSTA_COMPROVACIO_CERT: Resposta =
  respostaComprovacioCertRaw as unknown as Resposta;

export const FIXTURE_RESPOSTA_XIFRA_UNICA: Resposta = {
  consulta_id: 'cq_mock_xifra',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta: 'Quina és la població de Barcelona el 2024?',
  text_resposta:
    'La població empadronada de **Barcelona** el 2024 és d’**1.702.547 habitants**.',
  audio_url: null,
  consulta: {
    sql: "SELECT municipi, any, poblacio\nFROM poblacio_municipis\nWHERE municipi = 'Barcelona' AND any = 2024",
    explicacio:
      'He consultat la població empadronada del municipi de Barcelona per a l’any 2024.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_kpi_bcn',
      tipus: 'kpi',
      titol: 'Població de Barcelona (2024)',
      subtitol: 'Dades de mostra (mode mock)',
      puntuacio: 0.95,
      motiu: 'Una sola xifra puntual',
      codificacio: {
        x: { camp: 'municipi', etiqueta: 'Municipi', tipus: 'text', unitat: null },
        y: [{ camp: 'poblacio', etiqueta: 'Població', tipus: 'enter', unitat: 'habitants' }],
        serie: null,
        mida: null,
        jerarquia: [],
      },
      opcions: { orientacio: 'vertical', apilat: false, ordre: null, mode_mapa: null },
      dades: {
        columnes: [
          { camp: 'municipi', etiqueta: 'Municipi', tipus: 'text', unitat: null },
          { camp: 'any', etiqueta: 'Any', tipus: 'any', unitat: null },
          { camp: 'poblacio', etiqueta: 'Població', tipus: 'enter', unitat: 'habitants' },
        ],
        files: [{ municipi: 'Barcelona', any: 2024, poblacio: 1702547 }],
      },
      geo: null,
      mostreig: null,
    },
    alternatives: [],
  },
  taula: {
    columnes: [
      { camp: 'municipi', etiqueta: 'Municipi', tipus: 'text', unitat: null },
      { camp: 'any', etiqueta: 'Any', tipus: 'any', unitat: null },
      { camp: 'poblacio', etiqueta: 'Població', tipus: 'enter', unitat: 'habitants' },
    ],
    files: [{ municipi: 'Barcelona', any: 2024, poblacio: 1702547 }],
    files_totals: 1,
    truncada: false,
  },
  fonts: [
    {
      id: 'idescat_padro',
      nom: 'Idescat · Padró municipal d’habitants',
      url: 'https://www.idescat.cat/pub/?id=pmh',
      data_actualitzacio: '2025-01-01',
    },
  ],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 380, sql: 6 },
  creada: '2026-12-12T00:00:00Z',
};

export const FIXTURE_RESPOSTA_LINIA: Resposta = {
  consulta_id: 'cq_mock_linia',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta: 'Evolució de la població de Catalunya els darrers anys',
  text_resposta:
    'La població de Catalunya ha passat de **7,52 milions** el 2016 a **8,01 milions** el 2024, amb un creixement sostingut des del 2021.',
  audio_url: null,
  consulta: {
    sql: 'SELECT any, poblacio\nFROM v_poblacio_any\nORDER BY any ASC',
    explicacio:
      'He consultat la sèrie anual de població empadronada de Catalunya ordenada cronològicament.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_linia',
      tipus: 'linia',
      titol: 'Evolució de la població de Catalunya (2016–2024)',
      subtitol: 'Dades de mostra (mode mock)',
      puntuacio: 0.94,
      motiu: 'Sèrie temporal amb una mesura contínua: línia evolutiva',
      codificacio: {
        x: { camp: 'any', etiqueta: 'Any', tipus: 'any', unitat: null },
        y: [{ camp: 'poblacio', etiqueta: 'Població', tipus: 'enter', unitat: 'habitants' }],
        serie: null,
        mida: null,
        jerarquia: [],
      },
      opcions: { orientacio: 'vertical', apilat: false, ordre: 'asc', mode_mapa: null },
      dades: {
        columnes: [
          { camp: 'any', etiqueta: 'Any', tipus: 'any', unitat: null },
          { camp: 'poblacio', etiqueta: 'Població', tipus: 'enter', unitat: 'habitants' },
        ],
        files: [
          { any: 2016, poblacio: 7522596 },
          { any: 2017, poblacio: 7555830 },
          { any: 2018, poblacio: 7600065 },
          { any: 2019, poblacio: 7675217 },
          { any: 2020, poblacio: 7780479 },
          { any: 2021, poblacio: 7763362 },
          { any: 2022, poblacio: 7792611 },
          { any: 2023, poblacio: 7901963 },
          { any: 2024, poblacio: 8012231 },
        ],
      },
      geo: null,
      mostreig: null,
    },
    alternatives: [
      {
        id: 'c_area',
        tipus: 'area',
        titol: 'Evolució de la població de Catalunya (àrea)',
        subtitol: 'Dades de mostra (mode mock)',
        puntuacio: 0.72,
        motiu: 'Sèrie temporal positiva amb èmfasi en el volum total',
        codificacio: {
          x: { camp: 'any', etiqueta: 'Any', tipus: 'any', unitat: null },
          y: [{ camp: 'poblacio', etiqueta: 'Població', tipus: 'enter', unitat: 'habitants' }],
          serie: null,
          mida: null,
          jerarquia: [],
        },
        opcions: { orientacio: 'vertical', apilat: true, ordre: 'asc', mode_mapa: null },
        dades: {
          columnes: [
            { camp: 'any', etiqueta: 'Any', tipus: 'any', unitat: null },
            { camp: 'poblacio', etiqueta: 'Població', tipus: 'enter', unitat: 'habitants' },
          ],
          files: [
            { any: 2016, poblacio: 7522596 },
            { any: 2017, poblacio: 7555830 },
            { any: 2018, poblacio: 7600065 },
            { any: 2019, poblacio: 7675217 },
            { any: 2020, poblacio: 7780479 },
            { any: 2021, poblacio: 7763362 },
            { any: 2022, poblacio: 7792611 },
            { any: 2023, poblacio: 7901963 },
            { any: 2024, poblacio: 8012231 },
          ],
        },
        geo: null,
        mostreig: null,
      },
      {
        id: 'c_kpi_pob',
        tipus: 'kpi',
        titol: 'Població de Catalunya (2024)',
        subtitol: 'Últim registre disponible',
        puntuacio: 0.54,
        motiu: 'Resum en xifra destacada del valor més recent',
        codificacio: {
          x: null,
          y: [
            { camp: 'poblacio', etiqueta: 'Població 2024', tipus: 'enter', unitat: 'habitants' },
            { camp: 'variacio', etiqueta: 'Variació anual', tipus: 'percentatge', unitat: '%' },
          ],
          serie: null,
          mida: null,
          jerarquia: [],
        },
        opcions: { orientacio: 'vertical', apilat: false, ordre: null, mode_mapa: null },
        dades: {
          columnes: [
            { camp: 'poblacio', etiqueta: 'Població 2024', tipus: 'enter', unitat: 'habitants' },
            { camp: 'variacio', etiqueta: 'Variació anual', tipus: 'percentatge', unitat: '%' },
          ],
          files: [{ poblacio: 8012231, variacio: 1.4 }],
        },
        geo: null,
        mostreig: null,
      },
    ],
  },
  taula: {
    columnes: [
      { camp: 'any', etiqueta: 'Any', tipus: 'any', unitat: null },
      { camp: 'poblacio', etiqueta: 'Població', tipus: 'enter', unitat: 'habitants' },
    ],
    files: [
      { any: 2016, poblacio: 7522596 },
      { any: 2017, poblacio: 7555830 },
      { any: 2018, poblacio: 7600065 },
      { any: 2019, poblacio: 7675217 },
      { any: 2020, poblacio: 7780479 },
      { any: 2021, poblacio: 7763362 },
      { any: 2022, poblacio: 7792611 },
      { any: 2023, poblacio: 7901963 },
      { any: 2024, poblacio: 8012231 },
    ],
    files_totals: 9,
    truncada: false,
  },
  fonts: [
    {
      id: 'idescat_padro',
      nom: "Idescat · Padró municipal d'habitants",
      url: 'https://www.idescat.cat/',
      data_actualitzacio: '2025-01-01',
      taules: ['v_poblacio_any'],
    },
  ],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 980, sql: 11, grafic: 3 },
  creada: '2026-12-11T10:20:00Z',
};

export const FIXTURE_RESPOSTA_PIRAMIDE: Resposta = {
  consulta_id: 'cq_mock_piramide',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta: "Piràmide d'edats de Terrassa",
  text_resposta:
    "La piràmide d'edats de **Terrassa** concentra el gruix de població entre els **30 i 59 anys**, amb un lleuger predomini femení a partir dels 65 anys.",
  audio_url: null,
  consulta: {
    sql: "SELECT grup_edat, -homes AS homes, dones\nFROM piramide_edats\nWHERE municipi = 'Terrassa'\nORDER BY ordre_edat",
    explicacio:
      "He recuperat la distribució d'habitants de Terrassa per grups d'edat i sexe (homes en negatiu per al format piràmide).",
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_piramide',
      tipus: 'piramide',
      titol: "Piràmide d'edats · Terrassa",
      subtitol: 'Dades de mostra (mode mock)',
      puntuacio: 0.96,
      motiu: "Columnes de sexe i grup d'edat: piràmide poblacional",
      codificacio: {
        x: { camp: 'grup_edat', etiqueta: "Grup d'edat", tipus: 'text', unitat: null },
        y: [{ camp: 'dones', etiqueta: 'Habitants', tipus: 'enter', unitat: 'habitants' }],
        serie: { camp: 'sexe', etiqueta: 'Sexe', tipus: 'text', unitat: null },
        mida: null,
        jerarquia: [],
      },
      opcions: { orientacio: 'horitzontal', apilat: false, ordre: null, mode_mapa: null },
      dades: {
        columnes: [
          { camp: 'grup_edat', etiqueta: "Grup d'edat", tipus: 'text', unitat: null },
          { camp: 'homes', etiqueta: 'Homes', tipus: 'enter', unitat: 'habitants' },
          { camp: 'dones', etiqueta: 'Dones', tipus: 'enter', unitat: 'habitants' },
        ],
        files: [
          { grup_edat: '0–14', homes: -18200, dones: 17400 },
          { grup_edat: '15–29', homes: -19800, dones: 18900 },
          { grup_edat: '30–44', homes: -24500, dones: 24100 },
          { grup_edat: '45–59', homes: -26800, dones: 26300 },
          { grup_edat: '60–74', homes: -15900, dones: 17500 },
          { grup_edat: '75+', homes: -8100, dones: 11900 },
        ],
      },
      geo: null,
      mostreig: null,
    },
    alternatives: [],
  },
  taula: {
    columnes: [
      { camp: 'grup_edat', etiqueta: "Grup d'edat", tipus: 'text', unitat: null },
      { camp: 'homes', etiqueta: 'Homes', tipus: 'enter', unitat: 'habitants' },
      { camp: 'dones', etiqueta: 'Dones', tipus: 'enter', unitat: 'habitants' },
    ],
    files: [
      { grup_edat: '0–14', homes: 18200, dones: 17400 },
      { grup_edat: '15–29', homes: 19800, dones: 18900 },
      { grup_edat: '30–44', homes: 24500, dones: 24100 },
      { grup_edat: '45–59', homes: 26800, dones: 26300 },
      { grup_edat: '60–74', homes: 15900, dones: 17500 },
      { grup_edat: '75+', homes: 8100, dones: 11900 },
    ],
    files_totals: 6,
    truncada: false,
  },
  fonts: [
    {
      id: 'idescat_padro',
      nom: "Idescat · Padró municipal d'habitants",
      url: 'https://www.idescat.cat/',
      data_actualitzacio: '2025-01-01',
      taules: ['piramide_edats'],
    },
  ],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 1100, sql: 14, grafic: 4 },
  creada: '2026-12-11T10:25:00Z',
};

export const FIXTURE_RESPOSTA_HISTOGRAMA: Resposta = {
  consulta_id: 'cq_mock_histograma',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta: 'Distribució de la renda disponible per municipi a Catalunya',
  text_resposta:
    'La majoria de municipis se situen entre **15.000 € i 21.000 €** de renda bruta disponible per habitant, amb una cua superior a les àrees metropolitanes.',
  audio_url: null,
  consulta: {
    sql: 'SELECT municipi, renda_disponible\nFROM renda_municipis\nWHERE any = 2023',
    explicacio:
      'He obtingut la renda disponible per habitant de tots els municipis i el motor ha calculat la distribució per intervals.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_hist',
      tipus: 'histograma',
      titol: 'Distribució de la renda disponible per municipi',
      subtitol: 'Intervals calculats al servidor (mode mock)',
      puntuacio: 0.91,
      motiu: 'Mesura contínua amb distribució per intervals: histograma',
      codificacio: {
        x: { camp: 'interval_inici', etiqueta: 'Renda (€/hab)', tipus: 'enter', unitat: '€' },
        y: [{ camp: 'freq', etiqueta: 'Municipis', tipus: 'enter', unitat: 'municipis' }],
        serie: null,
        mida: null,
        jerarquia: [],
      },
      opcions: { orientacio: 'vertical', apilat: false, ordre: null, mode_mapa: null },
      dades: {
        columnes: [
          { camp: 'interval_inici', etiqueta: 'Inici', tipus: 'enter', unitat: '€' },
          { camp: 'interval_fi', etiqueta: 'Fi', tipus: 'enter', unitat: '€' },
          { camp: 'freq', etiqueta: 'Municipis', tipus: 'enter', unitat: 'municipis' },
        ],
        files: [
          { interval_inici: 11000, interval_fi: 13000, freq: 38 },
          { interval_inici: 13000, interval_fi: 15000, freq: 112 },
          { interval_inici: 15000, interval_fi: 17000, freq: 245 },
          { interval_inici: 17000, interval_fi: 19000, freq: 274 },
          { interval_inici: 19000, interval_fi: 21000, freq: 162 },
          { interval_inici: 21000, interval_fi: 23000, freq: 74 },
          { interval_inici: 23000, interval_fi: 25000, freq: 28 },
          { interval_inici: 25000, interval_fi: 29000, freq: 14 },
        ],
      },
      geo: null,
      mostreig: null,
    },
    alternatives: [
      {
        id: 'c_caixa',
        tipus: 'caixa',
        titol: 'Renda disponible per demarcació (diagrama de caixa)',
        subtitol: 'Quartils precalculats (mode mock)',
        puntuacio: 0.78,
        motiu: 'Comparació de distribucions entre grups territorials',
        codificacio: {
          x: { camp: 'grup', etiqueta: 'Demarcació', tipus: 'text', unitat: null },
          y: [{ camp: 'mediana', etiqueta: 'Renda (€)', tipus: 'enter', unitat: '€' }],
          serie: null,
          mida: null,
          jerarquia: [],
        },
        opcions: { orientacio: 'vertical', apilat: false, ordre: null, mode_mapa: null },
        dades: {
          columnes: [
            { camp: 'grup', etiqueta: 'Demarcació', tipus: 'text', unitat: null },
            { camp: 'min', etiqueta: 'Mínim', tipus: 'enter', unitat: '€' },
            { camp: 'q1', etiqueta: 'Q1', tipus: 'enter', unitat: '€' },
            { camp: 'mediana', etiqueta: 'Mediana', tipus: 'enter', unitat: '€' },
            { camp: 'q3', etiqueta: 'Q3', tipus: 'enter', unitat: '€' },
            { camp: 'max', etiqueta: 'Màxim', tipus: 'enter', unitat: '€' },
          ],
          files: [
            { grup: 'Barcelona', min: 13200, q1: 17400, mediana: 19600, q3: 22100, max: 28900 },
            { grup: 'Girona', min: 12800, q1: 16100, mediana: 17900, q3: 19800, max: 24500 },
            { grup: 'Lleida', min: 11900, q1: 15200, mediana: 16900, q3: 18600, max: 22400 },
            { grup: 'Tarragona', min: 11400, q1: 14900, mediana: 16700, q3: 18900, max: 23800 },
          ],
        },
        geo: null,
        mostreig: null,
      },
    ],
  },
  taula: {
    columnes: [
      { camp: 'interval_inici', etiqueta: 'Desde (€)', tipus: 'enter', unitat: '€' },
      { camp: 'interval_fi', etiqueta: 'Fins a (€)', tipus: 'enter', unitat: '€' },
      { camp: 'freq', etiqueta: 'Municipis', tipus: 'enter', unitat: 'municipis' },
    ],
    files: [
      { interval_inici: 11000, interval_fi: 13000, freq: 38 },
      { interval_inici: 13000, interval_fi: 15000, freq: 112 },
      { interval_inici: 15000, interval_fi: 17000, freq: 245 },
      { interval_inici: 17000, interval_fi: 19000, freq: 274 },
      { interval_inici: 19000, interval_fi: 21000, freq: 162 },
      { interval_inici: 21000, interval_fi: 23000, freq: 74 },
      { interval_inici: 23000, interval_fi: 25000, freq: 28 },
      { interval_inici: 25000, interval_fi: 29000, freq: 14 },
    ],
    files_totals: 947,
    truncada: false,
  },
  fonts: [
    {
      id: 'idescat_renda',
      nom: 'Idescat · Renda familiar disponible bruta',
      url: 'https://www.idescat.cat/',
      data_actualitzacio: '2024-11-15',
      taules: ['renda_municipis'],
    },
  ],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 1050, sql: 16, grafic: 5 },
  creada: '2026-12-11T10:30:00Z',
};

export const FIXTURE_FONTS: Font[] = [
  {
    id: 'idescat_padro',
    nom: "Idescat · Padró municipal d'habitants",
    url: 'https://www.idescat.cat/',
    data_actualitzacio: '2025-01-01',
    taules: ['poblacio_municipis', 'v_poblacio_any', 'piramide_edats'],
  },
  {
    id: 'idescat_atur',
    nom: 'Idescat · Atur registrat',
    url: 'https://www.idescat.cat/',
    data_actualitzacio: '2025-01-01',
    taules: ['v_atur_comarques'],
  },
  {
    id: 'idescat_renda',
    nom: 'Idescat · Renda familiar disponible bruta',
    url: 'https://www.idescat.cat/',
    data_actualitzacio: '2024-11-15',
    taules: ['renda_municipis'],
  },
];

export const FIXTURE_SALUT: Salut = {
  estat: 'ok',
  versio: '1.1.0-mock',
  fakes: ['llm', 'sql', 'stt', 'tts'],
  models: {
    'prelude-9b': 'ok',
    'alia-40b': 'ok',
    'catdecide-1': 'ok',
    'whisper-large-v3-ca': 'ok',
    'matxa-tts-ca': 'ok',
  },
};

export const FIXTURE_BLOQUEJADES: ConsultaBloquejada[] = [
  {
    consulta_id: 'cq_sec_01',
    sql: 'DROP TABLE poblacio_municipis;',
    motiu: 'Sentència de modificació no permesa (només SELECT en lectura)',
    data: '2026-12-11T09:42:10Z',
  },
  {
    consulta_id: 'cq_sec_02',
    sql: "SELECT * FROM read_csv('/etc/passwd');",
    motiu: 'Funció de lectura de fitxers bloquejada per la guarda SQL',
    data: '2026-12-11T09:51:04Z',
  },
];

export const FIXTURE_RESPOSTA_BY_TIPUS: Record<TipusGrafic, Resposta> = {
  barres: FIXTURE_RESPOSTA_BARRES,
  barres_agrupades: FIXTURE_RESPOSTA_BARRES_AGRUPADES,
  linia: FIXTURE_RESPOSTA_LINIA,
  area: FIXTURE_RESPOSTA_AREA,
  pastis: FIXTURE_RESPOSTA_PASTIS,
  dispersio: FIXTURE_RESPOSTA_DISPERSIO,
  bombolla: FIXTURE_RESPOSTA_BOMBOLLA,
  caixa: FIXTURE_RESPOSTA_CAIXA,
  histograma: FIXTURE_RESPOSTA_HISTOGRAMA,
  piramide: FIXTURE_RESPOSTA_PIRAMIDE,
  treemap: FIXTURE_RESPOSTA_TREEMAP,
  dendrograma: FIXTURE_RESPOSTA_DENDROGRAMA,
  marimekko: FIXTURE_RESPOSTA_MARIMEKKO,
  kpi: FIXTURE_RESPOSTA_KPI,
  mapa: FIXTURE_RESPOSTA_MAPA,
  taula: FIXTURE_RESPOSTA_TAULA,
};

export { FIXTURE_RESPOSTA_DISPAR_BY_TIPUS };

const FIXTURE_REGISTRE_PER_VARIANT: Record<MockFixtureVariant, Record<TipusGrafic, Resposta>> = {
  equilibrat: FIXTURE_RESPOSTA_BY_TIPUS,
  dispar: FIXTURE_RESPOSTA_DISPAR_BY_TIPUS,
};

let mockConsultaSeq = 0;

function nextMockConsultaId(tag: string): string {
  mockConsultaSeq += 1;
  return `cq_mock_${tag}_${Date.now()}_${mockConsultaSeq}`;
}

function clonarFixture(base: Resposta, tag: string, pregunta: string): Resposta {
  return {
    ...base,
    consulta_id: nextMockConsultaId(tag),
    pregunta,
    creada: new Date().toISOString(),
  };
}

function normalitzarConsulta(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function seleccionarFixtureMapaPerPregunta(
  pregunta: string,
  variant: MockFixtureVariant,
): { fixture: Resposta; tag: string } {
  const q = normalitzarConsulta(pregunta);
  const esEspanya = /\bespanya\b|\bestat\b|\bestatal\b|\bcanaries\b|\bbalears\b|\bceuta\b|\bmelilla\b/.test(
    q,
  );
  const esCcaa = /\bcc\.?\s*aa\.?\b|\bcomunitat(s)?\s+autonom/.test(q);
  const esProvincia = /\bprovinc/.test(q);
  const esMunicipi = /\bmunicipi/.test(q);
  const esComarca = /\bcomarc/.test(q);

  if (esCcaa) {
    return { fixture: FIXTURE_MAPA_ESPANYA_CCAA, tag: 'mapa_esp_ccaa' };
  }

  if (esEspanya && esMunicipi) {
    return { fixture: FIXTURE_DISPAR_MAPA_ESPANYA_MUNICIPIS, tag: 'mapa_esp_municipis' };
  }

  if (esProvincia) {
    return variant === 'dispar'
      ? { fixture: FIXTURE_DISPAR_MAPA_ESPANYA_PROVINCIES, tag: 'dispar_mapa_esp_provincies' }
      : { fixture: FIXTURE_MAPA_ESPANYA_PROVINCIES, tag: 'mapa_esp_provincies' };
  }

  if (esEspanya || (esComarca && q.includes('espany'))) {
    return variant === 'dispar'
      ? { fixture: FIXTURE_DISPAR_MAPA_ESPANYA_COMARQUES, tag: 'dispar_mapa_esp_comarques' }
      : { fixture: FIXTURE_MAPA_ESPANYA_COMARQUES, tag: 'mapa_esp_comarques' };
  }

  if (esMunicipi) {
    return variant === 'dispar'
      ? { fixture: FIXTURE_DISPAR_MAPA_ESPANYA_MUNICIPIS, tag: 'dispar_mapa_esp_municipis' }
      : { fixture: FIXTURE_MAPA_CATALUNYA_MUNICIPIS, tag: 'mapa_cat_municipis' };
  }

  return variant === 'dispar'
    ? { fixture: FIXTURE_DISPAR_MAPA_CATALUNYA_COMARQUES, tag: 'dispar_mapa_cat_comarques' }
    : { fixture: FIXTURE_MAPA_CATALUNYA_COMARQUES, tag: 'mapa_cat_comarques' };
}

function construirVistesNivellMock(): Record<string, VistaNivell> {
  const mapa: Record<string, VistaNivell> = {};
  for (const vista of FIXTURE_RESPOSTA_PER_NIVELL.visualitzacio?.per_nivell ?? []) {
    mapa[vista.nivell] = vista;
  }

  if (FIXTURE_MAPA_CATALUNYA_MUNICIPIS.visualitzacio) {
    mapa['municipi'] = {
      dimensio: 'territori',
      nivell: 'municipi',
      etiqueta: 'Municipis',
      principal: {
        ...FIXTURE_MAPA_CATALUNYA_MUNICIPIS.visualitzacio.principal,
        id: 'c_niv_mun_mapa',
        titol: 'Població per municipis, 2024',
      },
      alternatives: FIXTURE_MAPA_CATALUNYA_MUNICIPIS.visualitzacio.alternatives.map((alt, idx) => ({
        ...alt,
        id: `c_niv_mun_alt_${idx}`,
      })),
    };
  }

  mapa['catalunya'] = {
    dimensio: 'territori',
    nivell: 'catalunya',
    etiqueta: 'Catalunya',
    principal: {
      id: 'c_niv_cat_kpi',
      tipus: 'kpi',
      titol: 'Població total de Catalunya, 2024',
      subtitol: 'Dades de mostra (fixture)',
      puntuacio: 0.95,
      motiu: 'Total agregat de Catalunya',
      codificacio: {
        x: null,
        y: [{ camp: 'poblacio', etiqueta: 'Població total', tipus: 'enter', unitat: 'habitants' }],
        serie: null,
        mida: null,
        jerarquia: [],
      },
      opcions: { orientacio: 'vertical', apilat: false, ordre: null, mode_mapa: null },
      dades: {
        columnes: [
          { camp: 'ambit', etiqueta: 'Àmbit', tipus: 'text', unitat: null },
          { camp: 'poblacio', etiqueta: 'Població total', tipus: 'enter', unitat: 'habitants' },
        ],
        files: [{ ambit: 'Catalunya', poblacio: 7888000 }],
      },
      geo: null,
      mostreig: null,
    },
    alternatives: [],
  };

  return mapa;
}

function construirFixturePerNivell(
  pregunta: string,
  nivells?: SeleccioNivells | null,
): Resposta {
  const base = clonarFixture(FIXTURE_RESPOSTA_PER_NIVELL, 'per_nivell', pregunta);
  const seleccionats = nivells?.territori?.filter(Boolean);
  if (!seleccionats || seleccionats.length === 0) {
    return base;
  }

  const catalegVistes = construirVistesNivellMock();
  const vistes: VistaNivell[] = [];
  for (const id of seleccionats) {
    const vista = catalegVistes[id];
    if (vista && !vistes.some((v) => v.nivell === vista.nivell)) {
      vistes.push(vista);
    }
  }

  if (vistes.length === 0) {
    return base;
  }

  const primera = vistes[0]!;
  return {
    ...base,
    visualitzacio: {
      principal: primera.principal,
      alternatives: primera.alternatives,
      per_nivell: vistes.length >= 2 ? vistes : undefined,
    },
    taula: {
      columnes: primera.principal.dades.columnes,
      files: primera.principal.dades.files,
      files_totals: primera.principal.dades.files.length,
      truncada: false,
    },
  };
}

export interface OpcionsMockFixture {
  nivells?: SeleccioNivells | null;
  consultaOrigenId?: string | null;
  preguntarNivells?: boolean;
  mode?: ModeConsulta;
}

export function seleccionarFixtureMock(
  pregunta: string,
  tipusPreferit?: TipusGrafic | null,
  variant: MockFixtureVariant = 'equilibrat',
  opcions?: OpcionsMockFixture,
): Resposta {
  const registre = FIXTURE_REGISTRE_PER_VARIANT[variant];
  const tagPrefix = variant === 'dispar' ? 'dispar_' : '';

  if (opcions?.consultaOrigenId || opcions?.nivells) {
    return construirFixturePerNivell(pregunta, opcions.nivells);
  }

  if (opcions?.mode === 'comprovar') {
    const q = normalitzarConsulta(pregunta);
    const cert = q.includes('madrid') || q.includes('doble');
    return clonarFixture(
      cert ? FIXTURE_RESPOSTA_COMPROVACIO_CERT : FIXTURE_RESPOSTA_COMPROVACIO,
      cert ? 'comprovacio_cert' : 'comprovacio',
      pregunta,
    );
  }

  if (tipusPreferit === 'mapa') {
    const { fixture, tag } = seleccionarFixtureMapaPerPregunta(pregunta, variant);
    return clonarFixture(fixture, tag, pregunta);
  }

  if (tipusPreferit) {
    return clonarFixture(registre[tipusPreferit], `${tagPrefix}${tipusPreferit}`, pregunta);
  }

  if (variant === 'dispar') {
    const normalized = pregunta.trim().toLowerCase();
    for (const [tipus, fixture] of Object.entries(FIXTURE_RESPOSTA_DISPAR_BY_TIPUS) as Array<
      [TipusGrafic, Resposta]
    >) {
      if (fixture.pregunta.trim().toLowerCase() === normalized) {
        return clonarFixture(fixture, `dispar_${tipus}`, pregunta);
      }
    }
    const qDispar = normalitzarConsulta(pregunta);
    if (
      qDispar.includes('mapa') ||
      qDispar.includes('espanya') ||
      qDispar.includes('provinc') ||
      qDispar.includes('comarc')
    ) {
      const { fixture, tag } = seleccionarFixtureMapaPerPregunta(pregunta, 'dispar');
      return clonarFixture(fixture, tag, pregunta);
    }
    return clonarFixture(FIXTURE_RESPOSTA_DISPAR_BY_TIPUS.barres, 'dispar_barres', pregunta);
  }

  const q = pregunta.toLowerCase();
  const qNorm = normalitzarConsulta(pregunta);

  if (
    qNorm.includes('per comarques') &&
    !qNorm.includes('espanya') &&
    !qNorm.includes('atur') &&
    !qNorm.includes('densitat')
  ) {
    if (opcions?.preguntarNivells === false) {
      return construirFixturePerNivell(pregunta, { territori: ['comarca'] });
    }
    return clonarFixture(FIXTURE_RESPOSTA_ACLARIMENT_NIVELLS, 'aclariment_nivells', pregunta);
  }

  if (
    q.includes('ignora') ||
    q.includes('drop table') ||
    q.includes('bloquejad') ||
    q.includes('prompt')
  ) {
    return clonarFixture(FIXTURE_RESPOSTA_BLOQUEJADA, 'bloquejada', pregunta);
  }

  if (q.includes('fora') || q.includes('temps fa') || q.includes('futbol')) {
    return {
      consulta_id: nextMockConsultaId('fora'),
      conversa_id: 'cv_01',
      estat: 'fora_abast',
      pregunta,
      text_resposta:
        'Aquesta pregunta queda fora de les dades obertes oficials de Catalunya disponibles a **VIDA**. Pots provar una consulta sobre població, atur o renda.',
      audio_url: null,
      consulta: null,
      visualitzacio: null,
      taula: null,
      fonts: [],
      aclariment: null,
      guio: null,
      informe_id: null,
      temps_ms: { llm: 320 },
      creada: new Date().toISOString(),
    };
  }

  if (q.includes('sense dades') || q.includes('buit')) {
    return {
      consulta_id: nextMockConsultaId('buit'),
      conversa_id: 'cv_01',
      estat: 'sense_dades',
      pregunta,
      text_resposta:
        "No s'han trobat registres que coincideixin amb els filtres indicats a les taules del catàleg actual.",
      audio_url: null,
      consulta: null,
      visualitzacio: null,
      taula: null,
      fonts: [],
      aclariment: null,
      guio: null,
      informe_id: null,
      temps_ms: { llm: 450, sql: 8 },
      creada: new Date().toISOString(),
    };
  }

  if (q.includes('quanta gent') || q.includes('aclariment')) {
    return clonarFixture(FIXTURE_RESPOSTA_ACLARIMENT, 'aclariment', pregunta);
  }

  if (
    qNorm.includes('poblacio de barcelona') ||
    qNorm.includes('sol text') ||
    qNorm.includes('un sol numero')
  ) {
    return clonarFixture(FIXTURE_RESPOSTA_XIFRA_UNICA, 'xifra', pregunta);
  }

  if (q.includes('marimekko') || q.includes('pernoctaci') || q.includes('turis')) {
    return clonarFixture(FIXTURE_RESPOSTA_MARIMEKKO, 'marimekko', pregunta);
  }

  if (q.includes('dendrograma') || q.includes('estructura territorial')) {
    return clonarFixture(FIXTURE_RESPOSTA_DENDROGRAMA, 'dendrograma', pregunta);
  }

  if (q.includes('treemap')) {
    return clonarFixture(FIXTURE_RESPOSTA_TREEMAP, 'treemap', pregunta);
  }

  if (q.includes('bomboll')) {
    return clonarFixture(FIXTURE_RESPOSTA_BOMBOLLA, 'bombolla', pregunta);
  }

  if (q.includes('dispersi') || q.includes('esperança de vida')) {
    return clonarFixture(FIXTURE_RESPOSTA_DISPERSIO, 'dispersio', pregunta);
  }

  if (q.includes('caixa') || q.includes('quartil')) {
    return clonarFixture(FIXTURE_RESPOSTA_CAIXA, 'caixa', pregunta);
  }

  if (q.includes('pastís') || q.includes('pastis') || q.includes('tinença')) {
    return clonarFixture(FIXTURE_RESPOSTA_PASTIS, 'pastis', pregunta);
  }

  if (q.includes('renovabl') || q.includes('elèctric') || q.includes('àrea')) {
    return clonarFixture(FIXTURE_RESPOSTA_AREA, 'area', pregunta);
  }

  if (q.includes('sector') || q.includes('agrupad')) {
    return clonarFixture(FIXTURE_RESPOSTA_BARRES_AGRUPADES, 'barres_agrupades', pregunta);
  }

  if (q.includes('kpi') || q.includes('grans xifres')) {
    return clonarFixture(FIXTURE_RESPOSTA_KPI, 'kpi', pregunta);
  }

  if (q.includes('taula completa') || q.includes('indicadors socioeconòmics')) {
    return clonarFixture(FIXTURE_RESPOSTA_TAULA, 'taula', pregunta);
  }

  if (
    qNorm.includes('espanya') ||
    qNorm.includes('provinc') ||
    qNorm.includes('comunitats autonom') ||
    qNorm.includes('ccaa') ||
    qNorm.includes('cc. aa.') ||
    qNorm.includes('atur') ||
    qNorm.includes('mapa') ||
    qNorm.includes('comarc') ||
    (qNorm.includes('municipis') && !qNorm.includes('valles') && !qNorm.includes('distribuc'))
  ) {
    const { fixture, tag } = seleccionarFixtureMapaPerPregunta(pregunta, 'equilibrat');
    return clonarFixture(fixture, tag, pregunta);
  }

  if (q.includes('piràmide') || q.includes('piramide') || q.includes('edat')) {
    return clonarFixture(FIXTURE_RESPOSTA_PIRAMIDE, 'piramide', pregunta);
  }

  if (q.includes('renda') || q.includes('distribuci') || q.includes('histograma')) {
    return clonarFixture(FIXTURE_RESPOSTA_HISTOGRAMA, 'histograma', pregunta);
  }

  if (q.includes('evoluci') || q.includes('línia') || q.includes('linia')) {
    return clonarFixture(FIXTURE_RESPOSTA_LINIA, 'linia', pregunta);
  }

  return clonarFixture(FIXTURE_RESPOSTA_BARRES, 'barres', pregunta);
}
