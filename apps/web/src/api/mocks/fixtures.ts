import conversesRaw from '../../../../../packages/contracts/fixtures/converses.json';
import eventsVeuRaw from '../../../../../packages/contracts/fixtures/events_veu.sse?raw';
import frasesPontRaw from '../../../../../packages/contracts/fixtures/frases_pont.json';
import respostaAclarimentRaw from '../../../../../packages/contracts/fixtures/resposta_aclariment.json';
import respostaBarresRaw from '../../../../../packages/contracts/fixtures/resposta_barres.json';
import respostaMapaRaw from '../../../../../packages/contracts/fixtures/resposta_mapa_comparativa.json';

import type {
  ConsultaBloquejada,
  ConversaResum,
  Font,
  FrasePont,
  Resposta,
  Salut,
  TipusGrafic,
} from '../types';

export const FIXTURE_EVENTS_VEU_SSE: string = eventsVeuRaw;
export const FIXTURE_CONVERSES: ConversaResum[] = conversesRaw as unknown as ConversaResum[];
export const FIXTURE_FRASES_PONT: FrasePont[] = frasesPontRaw as unknown as FrasePont[];
export const FIXTURE_RESPOSTA_BARRES: Resposta = respostaBarresRaw as unknown as Resposta;
export const FIXTURE_RESPOSTA_MAPA: Resposta = respostaMapaRaw as unknown as Resposta;
export const FIXTURE_RESPOSTA_ACLARIMENT: Resposta = respostaAclarimentRaw as unknown as Resposta;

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

export function seleccionarFixtureMock(
  pregunta: string,
  tipusPreferit?: TipusGrafic | null,
): Resposta {
  const q = pregunta.toLowerCase();

  if (q.includes('fora') || q.includes('temps fa') || q.includes('futbol')) {
    return {
      consulta_id: `cq_mock_${Date.now()}`,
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
      consulta_id: `cq_mock_${Date.now()}`,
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
    return {
      ...FIXTURE_RESPOSTA_ACLARIMENT,
      consulta_id: `cq_mock_${Date.now()}`,
      pregunta,
      creada: new Date().toISOString(),
    };
  }

  if (
    tipusPreferit === 'mapa' ||
    q.includes('atur') ||
    q.includes('mapa') ||
    q.includes('comarc')
  ) {
    return {
      ...FIXTURE_RESPOSTA_MAPA,
      consulta_id: `cq_mock_${Date.now()}`,
      pregunta,
      creada: new Date().toISOString(),
    };
  }

  if (
    tipusPreferit === 'piramide' ||
    q.includes('piràmide') ||
    q.includes('piramide') ||
    q.includes('edat')
  ) {
    return {
      ...FIXTURE_RESPOSTA_PIRAMIDE,
      consulta_id: `cq_mock_${Date.now()}`,
      pregunta,
      creada: new Date().toISOString(),
    };
  }

  if (
    tipusPreferit === 'histograma' ||
    tipusPreferit === 'caixa' ||
    q.includes('renda') ||
    q.includes('distribuci')
  ) {
    return {
      ...FIXTURE_RESPOSTA_HISTOGRAMA,
      consulta_id: `cq_mock_${Date.now()}`,
      pregunta,
      creada: new Date().toISOString(),
    };
  }

  if (
    tipusPreferit === 'linia' ||
    tipusPreferit === 'area' ||
    tipusPreferit === 'kpi' ||
    q.includes('evoluci')
  ) {
    return {
      ...FIXTURE_RESPOSTA_LINIA,
      consulta_id: `cq_mock_${Date.now()}`,
      pregunta,
      creada: new Date().toISOString(),
    };
  }

  return {
    ...FIXTURE_RESPOSTA_BARRES,
    consulta_id: `cq_mock_${Date.now()}`,
    pregunta,
    creada: new Date().toISOString(),
  };
}
