import type { Camp, Fila, Font, Resposta, TipusGrafic } from '../types';

const FONT_PADRO: Font = {
  id: 'idescat_padro',
  nom: "Idescat · Padró municipal d'habitants",
  url: 'https://www.idescat.cat/',
  data_actualitzacio: '2025-01-01',
  taules: ['poblacio_municipis', 'v_densitat_comarques', 'piramide_rural'],
};

const FONT_ECONOMIA: Font = {
  id: 'idescat_economia',
  nom: 'Idescat · Comptes econòmics i pressupostos locals',
  url: 'https://www.idescat.cat/',
  data_actualitzacio: '2025-01-18',
  taules: ['v_produccio_sectorial_comarca', 'v_pressupost_municipal'],
};

const FONT_AIGUA: Font = {
  id: 'aca_hidrologia',
  nom: "ACA · Estats hidrològics i demandes d'aigua",
  url: 'https://aca.gencat.cat/',
  data_actualitzacio: '2025-02-04',
  taules: ['v_demanda_hidrica_mensual'],
};

const FONT_ENERGIA: Font = {
  id: 'icaen_energia',
  nom: 'ICAEN · Balanç energètic de Catalunya',
  url: 'https://icaen.gencat.cat/',
  data_actualitzacio: '2025-02-01',
  taules: ['v_mix_electric_historic'],
};

const FONT_HABITATGE: Font = {
  id: 'incasol_lloguer',
  nom: 'INCASÒL · Fiances de lloguer i valor del sòl',
  url: 'https://incasol.gencat.cat/',
  data_actualitzacio: '2025-01-14',
  taules: ['v_lloguer_municipis', 'v_densitat_sol_comarques'],
};

const FONT_TURISME: Font = {
  id: 'idescat_turisme',
  nom: "Idescat · Enquesta d'ocupació hotelera",
  url: 'https://www.idescat.cat/',
  data_actualitzacio: '2025-01-12',
  taules: ['v_pernoctacions_marca_extrema'],
};

// 1. BARRES: 12 categories amb 5 ordres de magnitud (25 vs 1.702.547) i barreja d'etiquetes curtes/llargues.
const BARRES_COLS: Camp[] = [
  { camp: 'municipi', etiqueta: 'Municipi', tipus: 'text', unitat: null },
  { camp: 'habitants', etiqueta: 'Habitants', tipus: 'enter', unitat: 'hab' },
];

const BARRES_FILES: Fila[] = [
  { municipi: 'Barcelona', habitants: 1702547 },
  { municipi: 'Sant Jaume de Frontanyà', habitants: 25 },
  { municipi: "L'Hospitalet de Llobregat", habitants: 279993 },
  { municipi: 'Gisclareny', habitants: 28 },
  { municipi: 'Sabadell', habitants: 222177 },
  { municipi: 'La Quar', habitants: 42 },
  { municipi: 'Santa Coloma de Gramenet', habitants: 121203 },
  { municipi: 'Vallfogona de Riucorb', habitants: 89 },
  { municipi: 'Vic', habitants: 49530 },
  { municipi: 'Castellfollit de la Roca', habitants: 942 },
  { municipi: 'Olot', habitants: 38910 },
  { municipi: 'Sant Quirze Safaja', habitants: 668 },
];

export const FIXTURE_DISPAR_BARRES: Resposta = {
  consulta_id: 'cq_dispar_barres',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta: 'Compara la població extrema entre Barcelona i els micropobles més petits de Catalunya',
  text_resposta:
    'La bretxa poblacional abraça gairebé **cinc ordres de magnitud**: **Barcelona** supera els **1,70 milions d’habitants**, mentre que **Sant Jaume de Frontanyà** (**25 hab.**) i **Gisclareny** (**28 hab.**) queden per sota de la trentena.',
  audio_url: null,
  consulta: {
    sql: 'SELECT municipi, habitants\nFROM poblacio_municipis\nWHERE seleccio_extrema = true\nORDER BY habitants DESC',
    explicacio:
      'He seleccionat 12 municipis catalans amb contrast extrem de població (grans ciutats metropolitanes i micropobles) i etiquetes de longitud molt diversa.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_dispar_barres_v',
      tipus: 'barres',
      titol: 'Contrast extrem de població municipal (12 municipis)',
      subtitol: 'Vertical ordenat · rang de 25 a 1.702.547 habitants (dades dispars)',
      puntuacio: 0.95,
      motiu: '12 categories amb 5 ordres de magnitud: barres verticals ordenades',
      codificacio: {
        x: BARRES_COLS[0]!,
        y: [BARRES_COLS[1]!],
        serie: null,
        mida: null,
        jerarquia: [],
      },
      opcions: { orientacio: 'vertical', apilat: false, ordre: 'desc', mode_mapa: null },
      dades: { columnes: BARRES_COLS, files: BARRES_FILES },
      geo: null,
      mostreig: null,
    },
    alternatives: [
      {
        id: 'c_dispar_barres_h',
        tipus: 'barres',
        titol: 'Contrast extrem de població municipal (horitzontal)',
        subtitol: 'Ordre de dalt a baix amb etiquetes llargues (dades dispars)',
        puntuacio: 0.91,
        motiu:
          'Orientació horitzontal per validar lectura d’etiquetes llargues i animació de dalt a baix',
        codificacio: {
          x: BARRES_COLS[0]!,
          y: [BARRES_COLS[1]!],
          serie: null,
          mida: null,
          jerarquia: [],
        },
        opcions: { orientacio: 'horitzontal', apilat: false, ordre: 'desc', mode_mapa: null },
        dades: { columnes: BARRES_COLS, files: BARRES_FILES },
        geo: null,
        mostreig: null,
      },
      {
        id: 'c_dispar_barres_mixt',
        tipus: 'barres',
        titol: 'Contrast extrem alternat (pics gegants i micropobles)',
        subtitol: 'Ordre original sense ordenar per accentuar salts d’escala',
        puntuacio: 0.84,
        motiu: 'Alterna valors màxims i mínims contigus per validar l’animació barra per barra',
        codificacio: {
          x: BARRES_COLS[0]!,
          y: [BARRES_COLS[1]!],
          serie: null,
          mida: null,
          jerarquia: [],
        },
        opcions: { orientacio: 'vertical', apilat: false, ordre: null, mode_mapa: null },
        dades: { columnes: BARRES_COLS, files: BARRES_FILES },
        geo: null,
        mostreig: null,
      },
    ],
  },
  taula: {
    columnes: BARRES_COLS,
    files: BARRES_FILES,
    files_totals: BARRES_FILES.length,
    truncada: false,
  },
  fonts: [FONT_PADRO],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 910, sql: 11, grafic: 4 },
  creada: '2026-12-11T11:00:00Z',
};

// 2. BARRES AGRUPADES: 6 grups × 4 sèries amb perfils oposats (un grup massiu, un mínim, sèries dominants i zeros).
const AGRUP_COLS: Camp[] = [
  { camp: 'comarca', etiqueta: 'Comarca', tipus: 'text', unitat: null },
  { camp: 'serveis_digitals', etiqueta: 'Serveis digitals', tipus: 'enter', unitat: 'M€' },
  { camp: 'industria_quimica', etiqueta: 'Indústria química', tipus: 'enter', unitat: 'M€' },
  { camp: 'agricultura', etiqueta: 'Agricultura intensiva', tipus: 'enter', unitat: 'M€' },
  { camp: 'turisme_neu', etiqueta: 'Turisme de neu', tipus: 'enter', unitat: 'M€' },
];

const AGRUP_FILES: Fila[] = [
  {
    comarca: 'Barcelonès',
    serveis_digitals: 1850000,
    industria_quimica: 145000,
    agricultura: 420,
    turisme_neu: 0,
  },
  {
    comarca: 'Tarragonès',
    serveis_digitals: 92000,
    industria_quimica: 685000,
    agricultura: 11500,
    turisme_neu: 0,
  },
  {
    comarca: 'Alta Ribagorça',
    serveis_digitals: 680,
    industria_quimica: 45,
    agricultura: 310,
    turisme_neu: 9400,
  },
  {
    comarca: 'Segrià',
    serveis_digitals: 64000,
    industria_quimica: 18200,
    agricultura: 425000,
    turisme_neu: 0,
  },
  {
    comarca: "Val d'Aran",
    serveis_digitals: 19400,
    industria_quimica: 120,
    agricultura: 85,
    turisme_neu: 245000,
  },
  {
    comarca: 'Priorat',
    serveis_digitals: 510,
    industria_quimica: 0,
    agricultura: 4800,
    turisme_neu: 0,
  },
];

const AGRUP_LONG_COLS: Camp[] = [
  { camp: 'comarca', etiqueta: 'Comarca', tipus: 'text', unitat: null },
  { camp: 'sector', etiqueta: 'Sector', tipus: 'text', unitat: null },
  { camp: 'valor', etiqueta: 'Producció', tipus: 'enter', unitat: 'M€' },
];

const AGRUP_LONG_FILES: Fila[] = AGRUP_FILES.flatMap((row) => [
  { comarca: row['comarca']!, sector: 'Serveis digitals', valor: row['serveis_digitals']! },
  { comarca: row['comarca']!, sector: 'Indústria química', valor: row['industria_quimica']! },
  { comarca: row['comarca']!, sector: 'Agricultura intensiva', valor: row['agricultura']! },
  { comarca: row['comarca']!, sector: 'Turisme de neu', valor: row['turisme_neu']! },
]);

export const FIXTURE_DISPAR_BARRES_AGRUPADES: Resposta = {
  consulta_id: 'cq_dispar_barres_agrupades',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta:
    'Compara la producció sectorial extrema entre comarques metropolitanes, agrícoles i pirinenques',
  text_resposta:
    'Cada comarca presenta un perfil radicalment oposat: el **Barcelonès** multiplica per més de **350 vegades** el volum del **Priorat**, la química domina el **Tarragonès**, l’agricultura lidera el **Segrià** i el turisme de neu concentra l’activitat a la **Val d’Aran** mentre és nul a la costa.',
  audio_url: null,
  consulta: {
    sql: 'SELECT comarca, serveis_digitals, industria_quimica, agricultura, turisme_neu\nFROM v_produccio_sectorial_comarca\nWHERE any = 2024',
    explicacio:
      'He creuat quatre sectors amb especialització extrema en sis comarques de perfils contraposats i escales molt dispars.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_dispar_agrup_v',
      tipus: 'barres_agrupades',
      titol: 'Producció sectorial extrema per comarca (6 grups × 4 sèries)',
      subtitol: 'Agrupades verticals · múltiples columnes Y (dades dispars)',
      puntuacio: 0.94,
      motiu: '6 grups contraposats amb 4 sèries que apareixen sincronitzades grup per grup',
      codificacio: {
        x: AGRUP_COLS[0]!,
        y: AGRUP_COLS.slice(1),
        serie: null,
        mida: null,
        jerarquia: [],
      },
      opcions: { orientacio: 'vertical', apilat: false, ordre: null, mode_mapa: null },
      dades: { columnes: AGRUP_COLS, files: AGRUP_FILES },
      geo: null,
      mostreig: null,
    },
    alternatives: [
      {
        id: 'c_dispar_agrup_v_apilat',
        tipus: 'barres_agrupades',
        titol: 'Producció sectorial extrema apilada (vertical)',
        subtitol: 'Apilades verticals · contrast d’acumulat per grup',
        puntuacio: 0.88,
        motiu: 'Valida l’animació grup per grup en mode apilat vertical',
        codificacio: {
          x: AGRUP_COLS[0]!,
          y: AGRUP_COLS.slice(1),
          serie: null,
          mida: null,
          jerarquia: [],
        },
        opcions: { orientacio: 'vertical', apilat: true, ordre: null, mode_mapa: null },
        dades: { columnes: AGRUP_COLS, files: AGRUP_FILES },
        geo: null,
        mostreig: null,
      },
      {
        id: 'c_dispar_agrup_h',
        tipus: 'barres_agrupades',
        titol: 'Producció sectorial extrema (horitzontal)',
        subtitol: 'Agrupades horitzontals · animació de dalt a baix per grup',
        puntuacio: 0.85,
        motiu: 'Valida l’ordre visual de dalt a baix en horitzontal',
        codificacio: {
          x: AGRUP_COLS[0]!,
          y: AGRUP_COLS.slice(1),
          serie: null,
          mida: null,
          jerarquia: [],
        },
        opcions: { orientacio: 'horitzontal', apilat: false, ordre: null, mode_mapa: null },
        dades: { columnes: AGRUP_COLS, files: AGRUP_FILES },
        geo: null,
        mostreig: null,
      },
      {
        id: 'c_dispar_agrup_serie_h_apilat',
        tipus: 'barres_agrupades',
        titol: 'Producció sectorial per camp sèrie (horitzontal apilat)',
        subtitol: 'Format llarg amb codificacio.serie + apilat horitzontal',
        puntuacio: 0.82,
        motiu: 'Valida codificacio.serie amb apilat: true i orientació horitzontal',
        codificacio: {
          x: AGRUP_LONG_COLS[0]!,
          y: [AGRUP_LONG_COLS[2]!],
          serie: AGRUP_LONG_COLS[1]!,
          mida: null,
          jerarquia: [],
        },
        opcions: { orientacio: 'horitzontal', apilat: true, ordre: null, mode_mapa: null },
        dades: { columnes: AGRUP_LONG_COLS, files: AGRUP_LONG_FILES },
        geo: null,
        mostreig: null,
      },
    ],
  },
  taula: {
    columnes: AGRUP_COLS,
    files: AGRUP_FILES,
    files_totals: AGRUP_FILES.length,
    truncada: false,
  },
  fonts: [FONT_ECONOMIA],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 970, sql: 13, grafic: 5 },
  creada: '2026-12-11T11:01:00Z',
};

// 3. LÍNIA: 18 períodes (>12 → dataZoom!) × 3 sèries amb pics abruptes, caigudes brusques i contrast fort.
const LINIA_COLS: Camp[] = [
  { camp: 'mes', etiqueta: 'Mes', tipus: 'text', unitat: null },
  { camp: 'demanda_metro', etiqueta: 'Demanda metropolitana', tipus: 'enter', unitat: 'hm³' },
  { camp: 'regadiu', etiqueta: 'Regadiu agrícola', tipus: 'enter', unitat: 'hm³' },
  { camp: 'cabal_ecologic', etiqueta: 'Cabal ecològic', tipus: 'enter', unitat: 'hm³' },
];

const LINIA_FILES: Fila[] = [
  { mes: 'Gen 23', demanda_metro: 42800, regadiu: 180, cabal_ecologic: 140 },
  { mes: 'Feb 23', demanda_metro: 39200, regadiu: 210, cabal_ecologic: 110 },
  { mes: 'Mar 23', demanda_metro: 58400, regadiu: 6800, cabal_ecologic: 420 },
  { mes: 'Abr 23', demanda_metro: 24100, regadiu: 29400, cabal_ecologic: 190 },
  { mes: 'Mai 23', demanda_metro: 76500, regadiu: 48200, cabal_ecologic: 85 },
  { mes: 'Jun 23', demanda_metro: 94200, regadiu: 66900, cabal_ecologic: 60 },
  { mes: 'Jul 23', demanda_metro: 98400, regadiu: 71500, cabal_ecologic: 55 },
  { mes: 'Ago 23', demanda_metro: 61000, regadiu: 18900, cabal_ecologic: 9200 },
  { mes: 'Set 23', demanda_metro: 19200, regadiu: 1450, cabal_ecologic: 31500 },
  { mes: 'Oct 23', demanda_metro: 47800, regadiu: 390, cabal_ecologic: 4100 },
  { mes: 'Nov 23', demanda_metro: 84600, regadiu: 160, cabal_ecologic: 320 },
  { mes: 'Des 23', demanda_metro: 33400, regadiu: 120, cabal_ecologic: 180 },
  { mes: 'Gen 24', demanda_metro: 21800, regadiu: 140, cabal_ecologic: 95 },
  { mes: 'Feb 24', demanda_metro: 79100, regadiu: 320, cabal_ecologic: 14800 },
  { mes: 'Mar 24', demanda_metro: 51200, regadiu: 12400, cabal_ecologic: 26900 },
  { mes: 'Abr 24', demanda_metro: 88900, regadiu: 54300, cabal_ecologic: 1850 },
  { mes: 'Mai 24', demanda_metro: 29400, regadiu: 68400, cabal_ecologic: 410 },
  { mes: 'Jun 24', demanda_metro: 96100, regadiu: 74200, cabal_ecologic: 190 },
];

export const FIXTURE_DISPAR_LINIA: Resposta = {
  consulta_id: 'cq_dispar_linia',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta:
    'Evolució mensual extrema de demanda hídrica, regadiu i cabals ecològics a Catalunya (18 mesos)',
  text_resposta:
    'Al llarg dels **18 mesos** analitzats s’observen contrastos violents: la **demanda metropolitana** oscil·la entre caigudes de sequera (**19.200**) i pics propers a **98.400**, el **regadiu** salta de **120** a l’hivern fins a **74.200** a l’estiu i el **cabal ecològic** registra crescudes sobtades de fins a **31.500**.',
  audio_url: null,
  consulta: {
    sql: 'SELECT mes, demanda_metro, regadiu, cabal_ecologic\nFROM v_demanda_hidrica_mensual\nORDER BY ordre_mes ASC',
    explicacio:
      'He consultat 18 períodes mensuals consecutius amb tres sèries d’amplitud i volatilitat molt dispar per posar a prova el traç progressiu i el zoom temporal.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_dispar_linia_multi',
      tipus: 'linia',
      titol: 'Demanda hídrica i cabals extrems (18 mesos · 3 sèries)',
      subtitol: 'Pics sobtats, caigudes brusques i slider dataZoom (dades dispars)',
      puntuacio: 0.95,
      motiu: 'Sèrie temporal llarga (>12 punts) amb 3 sèries d’alta volatilitat: línia amb zoom',
      codificacio: {
        x: LINIA_COLS[0]!,
        y: LINIA_COLS.slice(1),
        serie: null,
        mida: null,
        jerarquia: [],
      },
      opcions: { orientacio: 'vertical', apilat: false, ordre: 'asc', mode_mapa: null },
      dades: { columnes: LINIA_COLS, files: LINIA_FILES },
      geo: null,
      mostreig: null,
    },
    alternatives: [
      {
        id: 'c_dispar_linia_una',
        tipus: 'linia',
        titol: 'Demanda metropolitana en solitari (18 mesos)',
        subtitol: 'Traç únic d’esquerra a dreta amb oscil·lacions abruptes',
        puntuacio: 0.79,
        motiu: 'Valida l’animació d’una sola línia llarga amb dataZoom',
        codificacio: {
          x: LINIA_COLS[0]!,
          y: [LINIA_COLS[1]!],
          serie: null,
          mida: null,
          jerarquia: [],
        },
        opcions: { orientacio: 'vertical', apilat: false, ordre: 'asc', mode_mapa: null },
        dades: { columnes: [LINIA_COLS[0]!, LINIA_COLS[1]!], files: LINIA_FILES },
        geo: null,
        mostreig: null,
      },
      {
        id: 'c_dispar_linia_area',
        tipus: 'area',
        titol: 'Demanda hídrica acumulada (àrea apilada)',
        subtitol: 'Flux seqüencial línia → caiguda d’àrea sobre 18 períodes',
        puntuacio: 0.74,
        motiu: 'Permet revisar l’animació seqüencial d’àrea amb 18 punts i dataZoom',
        codificacio: {
          x: LINIA_COLS[0]!,
          y: LINIA_COLS.slice(1),
          serie: null,
          mida: null,
          jerarquia: [],
        },
        opcions: { orientacio: 'vertical', apilat: true, ordre: 'asc', mode_mapa: null },
        dades: { columnes: LINIA_COLS, files: LINIA_FILES },
        geo: null,
        mostreig: null,
      },
    ],
  },
  taula: {
    columnes: LINIA_COLS,
    files: LINIA_FILES,
    files_totals: LINIA_FILES.length,
    truncada: false,
  },
  fonts: [FONT_AIGUA],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 1030, sql: 14, grafic: 5 },
  creada: '2026-12-11T11:02:00Z',
};

// 4. ÀREA: 4 sèries apilades × 14 anys (>12 punts) amb canvis dràstics de pes (desplomament + explosió des de 0).
const AREA_COLS: Camp[] = [
  { camp: 'any', etiqueta: 'Any', tipus: 'any', unitat: null },
  { camp: 'cicle_combinat', etiqueta: 'Cicle combinat', tipus: 'enter', unitat: 'GWh' },
  { camp: 'hidraulica', etiqueta: 'Hidràulica', tipus: 'enter', unitat: 'GWh' },
  { camp: 'eolica', etiqueta: 'Eòlica', tipus: 'enter', unitat: 'GWh' },
  { camp: 'solar_auto', etiqueta: 'Solar fotovoltaica', tipus: 'enter', unitat: 'GWh' },
];

const AREA_FILES: Fila[] = [
  { any: 2012, cicle_combinat: 16400, hidraulica: 4850, eolica: 880, solar_auto: 0 },
  { any: 2013, cicle_combinat: 15800, hidraulica: 5200, eolica: 1050, solar_auto: 0 },
  { any: 2014, cicle_combinat: 14900, hidraulica: 3900, eolica: 1240, solar_auto: 0 },
  { any: 2015, cicle_combinat: 16100, hidraulica: 1950, eolica: 1420, solar_auto: 15 },
  { any: 2016, cicle_combinat: 15200, hidraulica: 2680, eolica: 1690, solar_auto: 90 },
  { any: 2017, cicle_combinat: 13800, hidraulica: 920, eolica: 2350, solar_auto: 260 },
  { any: 2018, cicle_combinat: 11200, hidraulica: 4650, eolica: 2890, solar_auto: 640 },
  { any: 2019, cicle_combinat: 9600, hidraulica: 2150, eolica: 3600, solar_auto: 1450 },
  { any: 2020, cicle_combinat: 5400, hidraulica: 4920, eolica: 4120, solar_auto: 2800 },
  { any: 2021, cicle_combinat: 4100, hidraulica: 1180, eolica: 5400, solar_auto: 4950 },
  { any: 2022, cicle_combinat: 2950, hidraulica: 310, eolica: 6850, solar_auto: 7300 },
  { any: 2023, cicle_combinat: 1820, hidraulica: 490, eolica: 8100, solar_auto: 9600 },
  { any: 2024, cicle_combinat: 1340, hidraulica: 2980, eolica: 8850, solar_auto: 10900 },
  { any: 2025, cicle_combinat: 1150, hidraulica: 3920, eolica: 9400, solar_auto: 11800 },
];

export const FIXTURE_DISPAR_AREA: Resposta = {
  consulta_id: 'cq_dispar_area',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta:
    'Transició energètica extrema a Catalunya: desplomament del cicle combinat i auge solar (2012–2025)',
  text_resposta:
    'El mix pateix un **tomb radical** entre 2012 i 2025: el **cicle combinat** s’enfonsa de **16.400 GWh** a **1.150 GWh**, la **hidràulica** cau a mínims de **310 GWh** en sequera abans de rebotar, i la **solar fotovoltaica** passa de **0 GWh** a liderar amb **11.800 GWh**.',
  audio_url: null,
  consulta: {
    sql: 'SELECT any, cicle_combinat, hidraulica, eolica, solar_auto\nFROM v_mix_electric_historic\nORDER BY any ASC',
    explicacio:
      'He agregat quatre tecnologies amb canvis dràstics de pes al llarg de 14 anys per evidenciar el flux seqüencial d’entrada sèrie a sèrie.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_dispar_area_4',
      tipus: 'area',
      titol: 'Transició extrema del mix elèctric (4 sèries apilades · 2012–2025)',
      subtitol:
        'Flux seqüencial: línia d’esquerra a dreta → caiguda d’àrea per sèrie (dades dispars)',
      puntuacio: 0.96,
      motiu: '4 sèries apilades amb forts canvis de volum i inversió de pesos',
      codificacio: {
        x: AREA_COLS[0]!,
        y: AREA_COLS.slice(1),
        serie: null,
        mida: null,
        jerarquia: [],
      },
      opcions: { orientacio: 'vertical', apilat: true, ordre: 'asc', mode_mapa: null },
      dades: { columnes: AREA_COLS, files: AREA_FILES },
      geo: null,
      mostreig: null,
    },
    alternatives: [
      {
        id: 'c_dispar_area_1',
        tipus: 'area',
        titol: 'Explosió de la solar fotovoltaica (1 sèrie)',
        subtitol: 'De 0 GWh a 11.800 GWh · valida pressupost ~900 ms amb 1 sola sèrie',
        puntuacio: 0.84,
        motiu: 'Valida la seqüència línia → caiguda d’àrea amb una única sèrie',
        codificacio: {
          x: AREA_COLS[0]!,
          y: [AREA_COLS[4]!],
          serie: null,
          mida: null,
          jerarquia: [],
        },
        opcions: { orientacio: 'vertical', apilat: true, ordre: 'asc', mode_mapa: null },
        dades: { columnes: [AREA_COLS[0]!, AREA_COLS[4]!], files: AREA_FILES },
        geo: null,
        mostreig: null,
      },
      {
        id: 'c_dispar_area_linia',
        tipus: 'linia',
        titol: 'Transició extrema del mix elèctric (línies individuals)',
        subtitol: 'Comparativa no apilada de les quatre tecnologies',
        puntuacio: 0.8,
        motiu: 'Permet comparar el creuament directe de les corbes sense apilar',
        codificacio: {
          x: AREA_COLS[0]!,
          y: AREA_COLS.slice(1),
          serie: null,
          mida: null,
          jerarquia: [],
        },
        opcions: { orientacio: 'vertical', apilat: false, ordre: 'asc', mode_mapa: null },
        dades: { columnes: AREA_COLS, files: AREA_FILES },
        geo: null,
        mostreig: null,
      },
    ],
  },
  taula: {
    columnes: AREA_COLS,
    files: AREA_FILES,
    files_totals: AREA_FILES.length,
    truncada: false,
  },
  fonts: [FONT_ENERGIA],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 1040, sql: 12, grafic: 5 },
  creada: '2026-12-11T11:03:00Z',
};

// 5. PASTÍS: 1 porció dominant (>84 %) juntament amb porcions microscòpiques (<0,2 %).
const PASTIS_COLS: Camp[] = [
  { camp: 'territori', etiqueta: 'Àmbit territorial', tipus: 'text', unitat: null },
  { camp: 'poblacio', etiqueta: 'Població', tipus: 'enter', unitat: 'hab' },
];

const PASTIS_FILES: Fila[] = [
  { territori: 'Àrea Metropolitana de Barcelona', poblacio: 5380000 },
  { territori: 'Camp de Tarragona', poblacio: 552000 },
  { territori: 'Comarques Gironines', poblacio: 348000 },
  { territori: 'Terres de Ponent', poblacio: 112000 },
  { territori: 'Val d’Aran', poblacio: 10480 },
  { territori: 'Pallars Sobirà', poblacio: 7210 },
  { territori: 'Alta Ribagorça', poblacio: 4020 },
];

export const FIXTURE_DISPAR_PASTIS: Resposta = {
  consulta_id: 'cq_dispar_pastis',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta:
    'Concentració poblacional extrema entre l’Àrea Metropolitana i les comarques pirinenques',
  text_resposta:
    'L’**Àrea Metropolitana de Barcelona** absorbeix el **83,9 %** del total seleccionat, mentre que **Alta Ribagorça** (**0,06 %**), **Pallars Sobirà** (**0,11 %**) i **Val d’Aran** (**0,16 %**) representen porcions microscòpiques.',
  audio_url: null,
  consulta: {
    sql: 'SELECT territori, SUM(poblacio) AS poblacio\nFROM poblacio_municipis\nGROUP BY territori\nORDER BY poblacio DESC',
    explicacio:
      'He agregat la població en 7 territoris de mida extremadament desigual per comprovar porcions i etiquetes petites.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_dispar_pastis',
      tipus: 'pastis',
      titol: 'Concentració poblacional extrema (84 % vs. 0,06 %)',
      subtitol: 'Porció hegemònica i microsegments (dades dispars)',
      puntuacio: 0.9,
      motiu: 'Parts d’un total amb desequilibri extrem entre la categoria líder i les minoritàries',
      codificacio: {
        x: PASTIS_COLS[0]!,
        y: [PASTIS_COLS[1]!],
        serie: null,
        mida: null,
        jerarquia: [],
      },
      opcions: { orientacio: 'vertical', apilat: false, ordre: 'desc', mode_mapa: null },
      dades: { columnes: PASTIS_COLS, files: PASTIS_FILES },
      geo: null,
      mostreig: null,
    },
    alternatives: [
      {
        id: 'c_dispar_pastis_barres',
        tipus: 'barres',
        titol: 'Concentració poblacional extrema (barres horitzontals)',
        subtitol: null,
        puntuacio: 0.85,
        motiu:
          'Permet veure la diferència d’ordres de magnitud sense col·lisió d’etiquetes circulars',
        codificacio: {
          x: PASTIS_COLS[0]!,
          y: [PASTIS_COLS[1]!],
          serie: null,
          mida: null,
          jerarquia: [],
        },
        opcions: { orientacio: 'horitzontal', apilat: false, ordre: 'desc', mode_mapa: null },
        dades: { columnes: PASTIS_COLS, files: PASTIS_FILES },
        geo: null,
        mostreig: null,
      },
    ],
  },
  taula: {
    columnes: PASTIS_COLS,
    files: PASTIS_FILES,
    files_totals: PASTIS_FILES.length,
    truncada: false,
  },
  fonts: [FONT_PADRO],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 860, sql: 9, grafic: 3 },
  creada: '2026-12-11T11:04:00Z',
};

// 6. DISPERSIÓ: Clúster dens a valors baixos + outliers extrems en X i Y.
const DISPERSIO_COLS: Camp[] = [
  { camp: 'comarca', etiqueta: 'Comarca', tipus: 'text', unitat: null },
  { camp: 'demarcacio', etiqueta: 'Demarcació', tipus: 'text', unitat: null },
  { camp: 'densitat', etiqueta: 'Densitat', tipus: 'decimal', unitat: 'hab/km²' },
  { camp: 'preu_m2', etiqueta: 'Preu sòl', tipus: 'enter', unitat: '€/m²' },
];

const DISPERSIO_FILES: Fila[] = [
  { comarca: 'Barcelonès', demarcacio: 'Barcelona', densitat: 16050, preu_m2: 4680 },
  { comarca: 'Baix Llobregat', demarcacio: 'Barcelona', densitat: 1740, preu_m2: 2650 },
  { comarca: 'Vallès Occidental', demarcacio: 'Barcelona', densitat: 1645, preu_m2: 2420 },
  { comarca: 'Maresme', demarcacio: 'Barcelona', densitat: 1180, preu_m2: 2790 },
  { comarca: 'Berguedà', demarcacio: 'Barcelona', densitat: 34.5, preu_m2: 1120 },
  { comarca: 'Moianès', demarcacio: 'Barcelona', densitat: 43.2, preu_m2: 1490 },
  { comarca: 'Gironès', demarcacio: 'Girona', densitat: 358, preu_m2: 2380 },
  { comarca: 'Baix Empordà', demarcacio: 'Girona', densitat: 204, preu_m2: 3450 },
  { comarca: 'Cerdanya', demarcacio: 'Girona', densitat: 36.8, preu_m2: 4320 },
  { comarca: 'Ripollès', demarcacio: 'Girona', densitat: 26.9, preu_m2: 1210 },
  { comarca: 'Garrotxa', demarcacio: 'Girona', densitat: 84.1, preu_m2: 1580 },
  { comarca: 'Segrià', demarcacio: 'Lleida', densitat: 155, preu_m2: 1340 },
  { comarca: "Val d'Aran", demarcacio: 'Lleida', densitat: 16.5, preu_m2: 4890 },
  { comarca: 'Pallars Sobirà', demarcacio: 'Lleida', densitat: 4.9, preu_m2: 1520 },
  { comarca: 'Alta Ribagorça', demarcacio: 'Lleida', densitat: 9.4, preu_m2: 1690 },
  { comarca: 'Garrigues', demarcacio: 'Lleida', densitat: 23.8, preu_m2: 640 },
  { comarca: 'Tarragonès', demarcacio: 'Tarragona', densitat: 855, preu_m2: 2150 },
  { comarca: 'Baix Camp', demarcacio: 'Tarragona', densitat: 295, preu_m2: 1840 },
  { comarca: 'Priorat', demarcacio: 'Tarragona', densitat: 18.6, preu_m2: 890 },
  { comarca: 'Terra Alta', demarcacio: 'Tarragona', densitat: 15.2, preu_m2: 590 },
];

export const FIXTURE_DISPAR_DISPERSIO: Resposta = {
  consulta_id: 'cq_dispar_dispersio',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta: 'Densitat de població extrema i preu mitjà del sòl per comarca amb valors atípics',
  text_resposta:
    'La majoria de comarques s’agrupen per sota dels **400 hab/km²**, però apareixen dos **outliers extrems**: el **Barcelonès** (**16.050 hab/km²**, **4.680 €/m²**) i la **Val d’Aran** (**16,5 hab/km²** amb el preu més alt, **4.890 €/m²**).',
  audio_url: null,
  consulta: {
    sql: 'SELECT comarca, demarcacio, densitat, preu_m2\nFROM v_densitat_sol_comarques\nWHERE any = 2024',
    explicacio:
      'He creuat la densitat de població i el preu per m² de 20 comarques incloent extrems metropolitans i turístics de muntanya.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_dispar_dispersio',
      tipus: 'dispersio',
      titol: 'Densitat vs. preu del sòl amb outliers extrems (20 comarques)',
      subtitol: 'Clúster dens a baixa densitat + extrems Barcelonès i Val d’Aran (dades dispars)',
      puntuacio: 0.92,
      motiu: 'Dues mesures contínues amb clúster compacte i outliers en tots dos eixos',
      codificacio: {
        x: DISPERSIO_COLS[2]!,
        y: [DISPERSIO_COLS[3]!],
        serie: DISPERSIO_COLS[1]!,
        mida: null,
        jerarquia: [],
      },
      opcions: { orientacio: 'vertical', apilat: false, ordre: null, mode_mapa: null },
      dades: { columnes: DISPERSIO_COLS, files: DISPERSIO_FILES },
      geo: null,
      mostreig: null,
    },
    alternatives: [],
  },
  taula: {
    columnes: DISPERSIO_COLS,
    files: DISPERSIO_FILES,
    files_totals: DISPERSIO_FILES.length,
    truncada: false,
  },
  fonts: [FONT_HABITATGE, FONT_PADRO],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 980, sql: 14, grafic: 4 },
  creada: '2026-12-11T11:05:00Z',
};

// 7. BOMBOLLA: Bombolla gegant (1,70 M) vs micropunts (25 hab.) i extrems de renda i activitat.
const BOMBOLLA_COLS: Camp[] = [
  { camp: 'municipi', etiqueta: 'Municipi', tipus: 'text', unitat: null },
  { camp: 'renda', etiqueta: 'Renda (€/hab)', tipus: 'enter', unitat: '€' },
  { camp: 'taxa_activitat', etiqueta: "Taxa d'activitat", tipus: 'percentatge', unitat: '%' },
  { camp: 'poblacio', etiqueta: 'Població', tipus: 'enter', unitat: 'hab' },
];

const BOMBOLLA_FILES: Fila[] = [
  { municipi: 'Barcelona', renda: 24300, taxa_activitat: 63.8, poblacio: 1702547 },
  { municipi: "L'Hospitalet de Llobregat", renda: 15200, taxa_activitat: 60.1, poblacio: 279993 },
  { municipi: 'Matadepera', renda: 35900, taxa_activitat: 69.2, poblacio: 9780 },
  { municipi: 'Sant Cugat del Vallès', renda: 31400, taxa_activitat: 67.5, poblacio: 98621 },
  { municipi: 'Sant Just Desvern', renda: 33200, taxa_activitat: 68.1, poblacio: 20460 },
  { municipi: 'Salt', renda: 11400, taxa_activitat: 57.9, poblacio: 33900 },
  { municipi: 'Badia del Vallès', renda: 12100, taxa_activitat: 52.4, poblacio: 13160 },
  { municipi: 'Sant Jaume de Frontanyà', renda: 14800, taxa_activitat: 34.0, poblacio: 25 },
  { municipi: 'Gisclareny', renda: 13200, taxa_activitat: 29.5, poblacio: 28 },
  { municipi: 'La Quar', renda: 15900, taxa_activitat: 38.2, poblacio: 42 },
  { municipi: 'Naut Aran', renda: 27400, taxa_activitat: 74.8, poblacio: 1920 },
  { municipi: 'Ulldecona', renda: 11900, taxa_activitat: 49.6, poblacio: 6680 },
];

export const FIXTURE_DISPAR_BOMBOLLA: Resposta = {
  consulta_id: 'cq_dispar_bombolla',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta:
    'Contrast extrem de renda, activitat i població entre grans ciutats i micropobles catalans',
  text_resposta:
    'La dimensió de les bombolles abraça des de **Barcelona** (**1,70 M**) fins a **Sant Jaume de Frontanyà** (**25 hab.**), mentre la renda triplica entre **Salt** (**11.400 €**) i **Matadepera** (**35.900 €**) i l’activitat va del **29,5 %** al **74,8 %**.',
  audio_url: null,
  consulta: {
    sql: 'SELECT municipi, renda, taxa_activitat, poblacio\nFROM renda_municipis\nWHERE seleccio_extrema = true',
    explicacio:
      'He combinat tres variables amb rangs extrems per posar a prova l’escalat de radis i l’espaiament dels punts.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_dispar_bombolla',
      tipus: 'bombolla',
      titol: 'Renda, activitat i població extrema (12 municipis)',
      subtitol: 'Radi de 25 a 1.702.547 habitants amb outliers oposats (dades dispars)',
      puntuacio: 0.93,
      motiu: 'Tres variables numèriques amb ràtio de mida superior a 68.000:1',
      codificacio: {
        x: BOMBOLLA_COLS[1]!,
        y: [BOMBOLLA_COLS[2]!],
        serie: null,
        mida: BOMBOLLA_COLS[3]!,
        jerarquia: [],
      },
      opcions: { orientacio: 'vertical', apilat: false, ordre: null, mode_mapa: null },
      dades: { columnes: BOMBOLLA_COLS, files: BOMBOLLA_FILES },
      geo: null,
      mostreig: null,
    },
    alternatives: [],
  },
  taula: {
    columnes: BOMBOLLA_COLS,
    files: BOMBOLLA_FILES,
    files_totals: BOMBOLLA_FILES.length,
    truncada: false,
  },
  fonts: [FONT_ECONOMIA, FONT_PADRO],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 1010, sql: 15, grafic: 4 },
  creada: '2026-12-11T11:06:00Z',
};

// 8. CAIXA: Bigotis descomunals i asimetria extrema vs caixes ultracomprimides.
const CAIXA_COLS: Camp[] = [
  { camp: 'grup', etiqueta: 'Àmbit territorial', tipus: 'text', unitat: null },
  { camp: 'min', etiqueta: 'Mínim', tipus: 'enter', unitat: '€/mes' },
  { camp: 'q1', etiqueta: 'Q1', tipus: 'enter', unitat: '€/mes' },
  { camp: 'mediana', etiqueta: 'Mediana', tipus: 'enter', unitat: '€/mes' },
  { camp: 'q3', etiqueta: 'Q3', tipus: 'enter', unitat: '€/mes' },
  { camp: 'max', etiqueta: 'Màxim', tipus: 'enter', unitat: '€/mes' },
];

const CAIXA_FILES: Fila[] = [
  { grup: 'Àmbit Metropolità', min: 480, q1: 860, mediana: 1180, q3: 1890, max: 6450 },
  { grup: 'Alt Pirineu i Aran', min: 340, q1: 490, mediana: 580, q3: 920, max: 4850 },
  { grup: 'Comarques Gironines', min: 410, q1: 620, mediana: 780, q3: 1150, max: 3920 },
  { grup: 'Camp de Tarragona', min: 390, q1: 540, mediana: 640, q3: 790, max: 1850 },
  { grup: 'Ponent', min: 310, q1: 420, mediana: 465, q3: 520, max: 780 },
  { grup: "Terres de l'Ebre", min: 295, q1: 360, mediana: 390, q3: 425, max: 510 },
];

export const FIXTURE_DISPAR_CAIXA: Resposta = {
  consulta_id: 'cq_dispar_caixa',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta:
    'Dispersió extrema i valors atípics del preu de lloguer municipal per àmbit territorial',
  text_resposta:
    'L’**Àmbit Metropolità** i l’**Alt Pirineu i Aran** presenten cues superiors descomunals (fins a **6.450 €/mes** i **4.850 €/mes**), mentre que les **Terres de l’Ebre** concentren gairebé tot el mercat en una franja mínima de **360–425 €/mes**.',
  audio_url: null,
  consulta: {
    sql: 'SELECT ambit AS grup, min, q1, mediana, q3, max\nFROM v_lloguer_municipis\nWHERE any = 2024',
    explicacio:
      'He comparat els quartils precalculats del lloguer mensual entre sis àmbits amb dispersions i cues molt desiguals.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_dispar_caixa',
      tipus: 'caixa',
      titol: 'Dispersió extrema del lloguer mensual per àmbit (2024)',
      subtitol: 'Bigotis fins a 6.450 € enfront de caixes molt compactes (dades dispars)',
      puntuacio: 0.94,
      motiu: 'Quartils amb forts contrastos d’amplitud interquartílica i cues asimètriques',
      codificacio: {
        x: CAIXA_COLS[0]!,
        y: [{ camp: 'mediana', etiqueta: 'Lloguer (€/mes)', tipus: 'enter', unitat: '€/mes' }],
        serie: null,
        mida: null,
        jerarquia: [],
      },
      opcions: { orientacio: 'vertical', apilat: false, ordre: null, mode_mapa: null },
      dades: { columnes: CAIXA_COLS, files: CAIXA_FILES },
      geo: null,
      mostreig: null,
    },
    alternatives: [],
  },
  taula: {
    columnes: CAIXA_COLS,
    files: CAIXA_FILES,
    files_totals: CAIXA_FILES.length,
    truncada: false,
  },
  fonts: [FONT_HABITATGE],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 950, sql: 13, grafic: 4 },
  creada: '2026-12-11T11:07:00Z',
};

// 9. HISTOGRAMA: Distribució en L extremadament esbiaixada + intervals buits (0) + cua atípica llunyana.
const HIST_COLS: Camp[] = [
  { camp: 'interval_inici', etiqueta: 'Inici (hab)', tipus: 'enter', unitat: 'hab' },
  { camp: 'interval_fi', etiqueta: 'Fi (hab)', tipus: 'enter', unitat: 'hab' },
  { camp: 'freq', etiqueta: 'Municipis', tipus: 'enter', unitat: 'municipis' },
];

const HIST_FILES: Fila[] = [
  { interval_inici: 0, interval_fi: 1000, freq: 518 },
  { interval_inici: 1000, interval_fi: 2500, freq: 184 },
  { interval_inici: 2500, interval_fi: 5000, freq: 102 },
  { interval_inici: 5000, interval_fi: 10000, freq: 64 },
  { interval_inici: 10000, interval_fi: 25000, freq: 47 },
  { interval_inici: 25000, interval_fi: 50000, freq: 18 },
  { interval_inici: 50000, interval_fi: 100000, freq: 8 },
  { interval_inici: 100000, interval_fi: 200000, freq: 4 },
  { interval_inici: 200000, interval_fi: 400000, freq: 3 },
  { interval_inici: 400000, interval_fi: 800000, freq: 0 },
  { interval_inici: 800000, interval_fi: 1200000, freq: 0 },
  { interval_inici: 1200000, interval_fi: 1800000, freq: 1 },
];

export const FIXTURE_DISPAR_HISTOGRAMA: Resposta = {
  consulta_id: 'cq_dispar_histograma',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta:
    'Distribució fortament asimètrica de la població municipal a Catalunya (amb cua extrema)',
  text_resposta:
    'Més de la meitat dels **947 municipis** (**518**) tenen menys de **1.000 habitants**, mentre que després de dos trams completament buits apareix un únic **outlier extrem** a la cua dreta (**Barcelona**, >1,2 M).',
  audio_url: null,
  consulta: {
    sql: 'SELECT interval_inici, interval_fi, COUNT(*) AS freq\nFROM poblacio_municipis\nGROUP BY interval_inici, interval_fi',
    explicacio:
      'He generat 12 intervals de població municipal amb forta concentració inicial, trams buits i cua extrema.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_dispar_hist',
      tipus: 'histograma',
      titol: 'Distribució en L de la població municipal (518 vs. 0 i 1)',
      subtitol: '12 intervals amb asimetria extrema i forats buits (dades dispars)',
      puntuacio: 0.92,
      motiu: 'Distribució amb cua llarga i 518:1 de contrast entre el primer interval i la cua',
      codificacio: {
        x: HIST_COLS[0]!,
        y: [HIST_COLS[2]!],
        serie: null,
        mida: null,
        jerarquia: [],
      },
      opcions: { orientacio: 'vertical', apilat: false, ordre: null, mode_mapa: null },
      dades: { columnes: HIST_COLS, files: HIST_FILES },
      geo: null,
      mostreig: null,
    },
    alternatives: [],
  },
  taula: {
    columnes: HIST_COLS,
    files: HIST_FILES,
    files_totals: 947,
    truncada: false,
  },
  fonts: [FONT_PADRO],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 930, sql: 12, grafic: 4 },
  creada: '2026-12-11T11:08:00Z',
};

// 10. PIRÀMIDE: 10 franges d'edat molt invertides i asimètriques (envelliment extrem rural).
const PIRAMIDE_COLS: Camp[] = [
  { camp: 'grup_edat', etiqueta: "Grup d'edat", tipus: 'text', unitat: null },
  { camp: 'homes', etiqueta: 'Homes', tipus: 'enter', unitat: 'hab' },
  { camp: 'dones', etiqueta: 'Dones', tipus: 'enter', unitat: 'hab' },
];

const PIRAMIDE_FILES_NEG: Fila[] = [
  { grup_edat: '0–9', homes: -14, dones: 12 },
  { grup_edat: '10–19', homes: -21, dones: 18 },
  { grup_edat: '20–29', homes: -11, dones: 8 },
  { grup_edat: '30–39', homes: -39, dones: 22 },
  { grup_edat: '40–49', homes: -195, dones: 88 },
  { grup_edat: '50–59', homes: -440, dones: 250 },
  { grup_edat: '60–69', homes: -560, dones: 470 },
  { grup_edat: '70–79', homes: -380, dones: 640 },
  { grup_edat: '80–89', homes: -185, dones: 810 },
  { grup_edat: '90+', homes: -38, dones: 365 },
];

const PIRAMIDE_FILES_ABS: Fila[] = PIRAMIDE_FILES_NEG.map((row) => ({
  grup_edat: row['grup_edat']!,
  homes: Math.abs(Number(row['homes'])),
  dones: Number(row['dones']),
}));

export const FIXTURE_DISPAR_PIRAMIDE: Resposta = {
  consulta_id: 'cq_dispar_piramide',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta: 'Piràmide d’edats molt desequilibrada de municipis rurals envellits del Pirineu',
  text_resposta:
    'La piràmide està **completament invertida**: la base infantil i jove amb prou feines supera la desena per franja, mentre els grups de **80–89 anys** concentren **810 dones** enfront de **185 homes** i els **90+** multipliquen gairebé per deu el pes femení.',
  audio_url: null,
  consulta: {
    sql: 'SELECT grup_edat, -homes AS homes, dones\nFROM piramide_rural\nORDER BY ordre_edat',
    explicacio:
      'He agregat la població per franges decennals de micropobles envellits amb forta asimetria entre sexes i edats.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_dispar_piramide',
      tipus: 'piramide',
      titol: 'Piràmide invertida extrema · Municipis rurals del Pirineu',
      subtitol: 'Base mínima (<20) i cúspide molt asimètrica (dades dispars)',
      puntuacio: 0.95,
      motiu: 'Distribució per edat i sexe amb fort desequilibri entre franges i sexes',
      codificacio: {
        x: PIRAMIDE_COLS[0]!,
        y: [{ camp: 'dones', etiqueta: 'Habitants', tipus: 'enter', unitat: 'hab' }],
        serie: { camp: 'sexe', etiqueta: 'Sexe', tipus: 'text', unitat: null },
        mida: null,
        jerarquia: [],
      },
      opcions: { orientacio: 'horitzontal', apilat: false, ordre: null, mode_mapa: null },
      dades: { columnes: PIRAMIDE_COLS, files: PIRAMIDE_FILES_NEG },
      geo: null,
      mostreig: null,
    },
    alternatives: [],
  },
  taula: {
    columnes: PIRAMIDE_COLS,
    files: PIRAMIDE_FILES_ABS,
    files_totals: PIRAMIDE_FILES_ABS.length,
    truncada: false,
  },
  fonts: [FONT_PADRO],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 940, sql: 11, grafic: 4 },
  creada: '2026-12-11T11:09:00Z',
};

// 11. TREEMAP: Jerarquia molt desbalancejada (>700× entre el bloc gegant i els microblocs).
const TREEMAP_COLS: Camp[] = [
  { camp: 'demarcacio', etiqueta: 'Demarcació', tipus: 'text', unitat: null },
  { camp: 'comarca', etiqueta: 'Comarca', tipus: 'text', unitat: null },
  { camp: 'pressupost', etiqueta: 'Pressupost', tipus: 'enter', unitat: 'k€' },
];

const TREEMAP_FILES: Fila[] = [
  { demarcacio: 'Barcelona', comarca: 'Barcelonès', pressupost: 4250000 },
  { demarcacio: 'Barcelona', comarca: 'Vallès Occidental', pressupost: 1180000 },
  { demarcacio: 'Barcelona', comarca: 'Baix Llobregat', pressupost: 1040000 },
  { demarcacio: 'Barcelona', comarca: 'Moianès', pressupost: 16500 },
  { demarcacio: 'Barcelona', comarca: 'Lluçanès', pressupost: 6800 },
  { demarcacio: 'Tarragona', comarca: 'Tarragonès', pressupost: 380000 },
  { demarcacio: 'Tarragona', comarca: 'Priorat', pressupost: 11200 },
  { demarcacio: 'Tarragona', comarca: 'Terra Alta', pressupost: 12900 },
  { demarcacio: 'Girona', comarca: 'Gironès', pressupost: 295000 },
  { demarcacio: 'Girona', comarca: 'Alt Empordà', pressupost: 198000 },
  { demarcacio: 'Girona', comarca: 'Cerdanya', pressupost: 24600 },
  { demarcacio: 'Lleida', comarca: 'Segrià', pressupost: 268000 },
  { demarcacio: 'Lleida', comarca: 'Pallars Sobirà', pressupost: 9400 },
  { demarcacio: 'Lleida', comarca: 'Alta Ribagorça', pressupost: 5900 },
];

export const FIXTURE_DISPAR_TREEMAP: Resposta = {
  consulta_id: 'cq_dispar_treemap',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta: 'Jerarquia molt desbalancejada del pressupost municipal per demarcació i comarca',
  text_resposta:
    'El **Barcelonès** (**4,25 M k€**) supera en més de **720 vegades** el pressupost agregat de l’**Alta Ribagorça** (**5.900 k€**) i el **Lluçanès** (**6.800 k€**), generant un treemap extremadament desbalancejat.',
  audio_url: null,
  consulta: {
    sql: 'SELECT demarcacio, comarca, SUM(pressupost) AS pressupost\nFROM v_pressupost_municipal\nGROUP BY demarcacio, comarca',
    explicacio:
      'He agregat els pressupostos municipals en dos nivells jeràrquics amb un ràtio superior a 700:1 entre el bloc principal i els més petits.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_dispar_treemap',
      tipus: 'treemap',
      titol: 'Pressupost municipal desbalancejat (ràtio 720:1)',
      subtitol: 'Demarcació → Comarca · blocs gegants i microblocs (dades dispars)',
      puntuacio: 0.91,
      motiu: 'Jerarquia de 2 nivells amb forta concentració en una branca',
      codificacio: {
        x: null,
        y: [TREEMAP_COLS[2]!],
        serie: null,
        mida: null,
        jerarquia: [TREEMAP_COLS[0]!, TREEMAP_COLS[1]!],
      },
      opcions: { orientacio: 'vertical', apilat: false, ordre: 'desc', mode_mapa: null },
      dades: { columnes: TREEMAP_COLS, files: TREEMAP_FILES },
      geo: null,
      mostreig: null,
    },
    alternatives: [],
  },
  taula: {
    columnes: TREEMAP_COLS,
    files: TREEMAP_FILES,
    files_totals: TREEMAP_FILES.length,
    truncada: false,
  },
  fonts: [FONT_ECONOMIA],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 940, sql: 12, grafic: 4 },
  creada: '2026-12-11T11:10:00Z',
};

// 12. DENDROGRAMA: Macrobranca metropolitana molt ramificada enfront de branques mínimes d'un sol node.
const DENDRO_COLS: Camp[] = [
  { camp: 'demarcacio', etiqueta: 'Demarcació', tipus: 'text', unitat: null },
  { camp: 'comarca', etiqueta: 'Comarca', tipus: 'text', unitat: null },
  { camp: 'municipi', etiqueta: 'Municipi', tipus: 'text', unitat: null },
  { camp: 'poblacio', etiqueta: 'Població', tipus: 'enter', unitat: 'hab' },
];

const DENDRO_FILES: Fila[] = [
  { demarcacio: 'Barcelona', comarca: 'Barcelonès', municipi: 'Barcelona', poblacio: 1702547 },
  {
    demarcacio: 'Barcelona',
    comarca: 'Barcelonès',
    municipi: "L'Hospitalet de Llobregat",
    poblacio: 279993,
  },
  { demarcacio: 'Barcelona', comarca: 'Barcelonès', municipi: 'Badalona', poblacio: 227083 },
  {
    demarcacio: 'Barcelona',
    comarca: 'Barcelonès',
    municipi: 'Santa Coloma de Gramenet',
    poblacio: 121203,
  },
  { demarcacio: 'Barcelona', comarca: 'Vallès Occidental', municipi: 'Terrassa', poblacio: 228708 },
  { demarcacio: 'Barcelona', comarca: 'Vallès Occidental', municipi: 'Sabadell', poblacio: 222177 },
  {
    demarcacio: 'Barcelona',
    comarca: 'Vallès Occidental',
    municipi: 'Sant Cugat del Vallès',
    poblacio: 98621,
  },
  {
    demarcacio: 'Barcelona',
    comarca: 'Berguedà',
    municipi: 'Sant Jaume de Frontanyà',
    poblacio: 25,
  },
  { demarcacio: 'Barcelona', comarca: 'Berguedà', municipi: 'Gisclareny', poblacio: 28 },
  { demarcacio: 'Lleida', comarca: 'Alta Ribagorça', municipi: 'El Pont de Suert', poblacio: 2368 },
  {
    demarcacio: 'Tarragona',
    comarca: 'Priorat',
    municipi: 'La Morera de Montsant',
    poblacio: 152,
  },
];

export const FIXTURE_DISPAR_DENDROGRAMA: Resposta = {
  consulta_id: 'cq_dispar_dendrograma',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta:
    'Arbre territorial asimètric: macrobranca metropolitana enfront de micropobles del Pirineu',
  text_resposta:
    'L’arbre evidencia una **asimetria estructural extrema**: la branca de **Barcelona** concentra 9 fulles repartides en 3 subbranques (de **1,70 M** a **25 hab.**), mentre **Lleida** i **Tarragona** queden reduïdes a una sola fulla cadascuna.',
  audio_url: null,
  consulta: {
    sql: 'SELECT demarcacio, comarca, municipi, poblacio\nFROM poblacio_municipis\nWHERE arbre_asimetric = true',
    explicacio:
      'He construït una jerarquia de 3 nivells molt desequilibrada amb noms llargs i diferències extremes de població entre fulles.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_dispar_dendro',
      tipus: 'dendrograma',
      titol: 'Arbre territorial asimètric (macrobranca vs. fulla única)',
      subtitol: '3 nivells desbalancejats amb etiquetes llargues (dades dispars)',
      puntuacio: 0.9,
      motiu: 'Jerarquia asimètrica per provar distribució de branques i col·lisió de noms llargs',
      codificacio: {
        x: null,
        y: [DENDRO_COLS[3]!],
        serie: null,
        mida: null,
        jerarquia: [DENDRO_COLS[0]!, DENDRO_COLS[1]!, DENDRO_COLS[2]!],
      },
      opcions: { orientacio: 'horitzontal', apilat: false, ordre: null, mode_mapa: null },
      dades: { columnes: DENDRO_COLS, files: DENDRO_FILES },
      geo: null,
      mostreig: null,
    },
    alternatives: [],
  },
  taula: {
    columnes: DENDRO_COLS,
    files: DENDRO_FILES,
    files_totals: DENDRO_FILES.length,
    truncada: false,
  },
  fonts: [FONT_PADRO],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 920, sql: 10, grafic: 4 },
  creada: '2026-12-11T11:11:00Z',
};

// 13. MARIMEKKO: Columna hegemònica (~73 % d'amplada) vs microcolumnes (~1,5 %) i splits extrems (97 % vs 0 %).
const MARIMEKKO_COLS: Camp[] = [
  { camp: 'marca', etiqueta: 'Marca turística', tipus: 'text', unitat: null },
  { camp: 'procedencia', etiqueta: 'Procedència', tipus: 'text', unitat: null },
  { camp: 'pernoctacions', etiqueta: 'Pernoctacions', tipus: 'enter', unitat: 'nits' },
];

const MARIMEKKO_FILES: Fila[] = [
  { marca: 'Barcelona', procedencia: 'Internacional', pernoctacions: 24800000 },
  { marca: 'Barcelona', procedencia: "Resta d'Espanya", pernoctacions: 1900000 },
  { marca: 'Barcelona', procedencia: 'Catalunya', pernoctacions: 420000 },
  { marca: 'Costa Brava', procedencia: 'Internacional', pernoctacions: 5100000 },
  { marca: 'Costa Brava', procedencia: "Resta d'Espanya", pernoctacions: 1200000 },
  { marca: 'Costa Brava', procedencia: 'Catalunya', pernoctacions: 1850000 },
  { marca: 'Pirineus', procedencia: 'Internacional', pernoctacions: 95000 },
  { marca: 'Pirineus', procedencia: "Resta d'Espanya", pernoctacions: 240000 },
  { marca: 'Pirineus', procedencia: 'Catalunya', pernoctacions: 1120000 },
  { marca: "Terres de l'Ebre", procedencia: 'Internacional', pernoctacions: 18000 },
  { marca: "Terres de l'Ebre", procedencia: "Resta d'Espanya", pernoctacions: 145000 },
  { marca: "Terres de l'Ebre", procedencia: 'Catalunya', pernoctacions: 490000 },
  { marca: 'Terres de Lleida', procedencia: 'Internacional', pernoctacions: 0 },
  { marca: 'Terres de Lleida', procedencia: "Resta d'Espanya", pernoctacions: 12000 },
  { marca: 'Terres de Lleida', procedencia: 'Catalunya', pernoctacions: 380000 },
];

export const FIXTURE_DISPAR_MARIMEKKO: Resposta = {
  consulta_id: 'cq_dispar_marimekko',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta:
    'Contrast extrem de pernoctacions turístiques: domini absolut de Barcelona enfront de marques petites',
  text_resposta:
    '**Barcelona** ocupa més del **71 % de l’amplada total** amb un **91,4 %** de demanda internacional, mentre que **Terres de Lleida** representa amb prou feines l’**1 %** del volum i depèn en un **96,9 %** del visitant català (0 % internacional).',
  audio_url: null,
  consulta: {
    sql: 'SELECT marca, procedencia, pernoctacions\nFROM v_pernoctacions_marca_extrema\nWHERE any = 2024',
    explicacio:
      'He seleccionat cinc marques amb amplades de columna extremadament desiguals i segments nuls o residuals.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_dispar_marimekko',
      tipus: 'marimekko',
      titol: 'Pernoctacions extremes per marca i procedència (71 % vs. 1 %)',
      subtitol: 'Amplades molt desiguals i segments nuls (dades dispars)',
      puntuacio: 0.91,
      motiu: 'Dues categòriques amb contrast extrem de pes absolut i composició interna',
      codificacio: {
        x: MARIMEKKO_COLS[0]!,
        y: [MARIMEKKO_COLS[2]!],
        serie: MARIMEKKO_COLS[1]!,
        mida: null,
        jerarquia: [],
      },
      opcions: { orientacio: 'vertical', apilat: false, ordre: null, mode_mapa: null },
      dades: { columnes: MARIMEKKO_COLS, files: MARIMEKKO_FILES },
      geo: null,
      mostreig: null,
    },
    alternatives: [
      {
        id: 'c_dispar_marimekko_agrup',
        tipus: 'barres_agrupades',
        titol: 'Pernoctacions extremes (barres apilades per marca)',
        subtitol: null,
        puntuacio: 0.78,
        motiu: 'Comparació absoluta quan una columna del marimekko és massa estreta',
        codificacio: {
          x: MARIMEKKO_COLS[0]!,
          y: [MARIMEKKO_COLS[2]!],
          serie: MARIMEKKO_COLS[1]!,
          mida: null,
          jerarquia: [],
        },
        opcions: { orientacio: 'vertical', apilat: true, ordre: null, mode_mapa: null },
        dades: { columnes: MARIMEKKO_COLS, files: MARIMEKKO_FILES },
        geo: null,
        mostreig: null,
      },
    ],
  },
  taula: {
    columnes: MARIMEKKO_COLS,
    files: MARIMEKKO_FILES,
    files_totals: MARIMEKKO_FILES.length,
    truncada: false,
  },
  fonts: [FONT_TURISME],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 1020, sql: 13, grafic: 4 },
  creada: '2026-12-11T11:12:00Z',
};

// 14. KPI: Xifres descomunals, caiguda percentual negativa forta i decimal mínim.
const KPI_COLS: Camp[] = [
  { camp: 'pressupost_total', etiqueta: 'Pressupost agregat', tipus: 'enter', unitat: '€' },
  { camp: 'variacio_extrema', etiqueta: 'Caiguda interanual', tipus: 'percentatge', unitat: '%' },
  { camp: 'ratio_minima', etiqueta: 'Densitat mínima', tipus: 'decimal', unitat: 'hab/ha' },
];

const KPI_FILES: Fila[] = [
  { pressupost_total: 41285940000, variacio_extrema: -47.85, ratio_minima: 0.04 },
];

export const FIXTURE_DISPAR_KPI: Resposta = {
  consulta_id: 'cq_dispar_kpi',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta:
    'Indicadors extrems de pressupost agregat, caiguda interanual i ràtio mínima territorial',
  text_resposta:
    'Els tres indicadors extrems combinen un agregat superior als **41.285 milions €**, una caiguda interanual del **-47,85 %** i una densitat mínima de **0,04 hab/ha**.',
  audio_url: null,
  consulta: {
    sql: 'SELECT pressupost_total, variacio_extrema, ratio_minima\nFROM v_pressupost_municipal\nWHERE resum_extrem = true',
    explicacio:
      'He agregat tres magnituds d’escala oposada (milers de milions, percentatge negatiu i decimal mínim) per validar les targetes KPI.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_dispar_kpi',
      tipus: 'kpi',
      titol: 'Indicadors extrems de contrast (milers de milions vs. 0,04)',
      subtitol: 'Format català tabular per a xifres molt dispars (dades dispars)',
      puntuacio: 0.95,
      motiu: 'Una fila amb 3 mesures d’escala i signe extrems: targetes KPI',
      codificacio: { x: null, y: KPI_COLS, serie: null, mida: null, jerarquia: [] },
      opcions: { orientacio: 'vertical', apilat: false, ordre: null, mode_mapa: null },
      dades: { columnes: KPI_COLS, files: KPI_FILES },
      geo: null,
      mostreig: null,
    },
    alternatives: [],
  },
  taula: {
    columnes: KPI_COLS,
    files: KPI_FILES,
    files_totals: 1,
    truncada: false,
  },
  fonts: [FONT_ECONOMIA, FONT_PADRO],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 710, sql: 7, grafic: 2 },
  creada: '2026-12-11T11:13:00Z',
};

// 15. MAPA: Contrast territorial extrem (>3.200×) amb codis Idescat reals de 2 dígits en comparativa.
const MAPA_COLS: Camp[] = [
  { camp: 'codi_comarca', etiqueta: 'Codi comarca', tipus: 'codi_geo', unitat: null },
  { camp: 'comarca', etiqueta: 'Comarca', tipus: 'text', unitat: null },
  { camp: 'dens_2020', etiqueta: 'Densitat 2020', tipus: 'decimal', unitat: 'hab/km²' },
  { camp: 'dens_2024', etiqueta: 'Densitat 2024', tipus: 'decimal', unitat: 'hab/km²' },
];

const MAPA_FILES: Fila[] = [
  { codi_comarca: '13', comarca: 'Barcelonès', dens_2020: 15580.4, dens_2024: 16050.2 },
  { codi_comarca: '11', comarca: 'Baix Llobregat', dens_2020: 1692.1, dens_2024: 1740.8 },
  { codi_comarca: '40', comarca: 'Vallès Occidental', dens_2020: 1598.6, dens_2024: 1645.3 },
  { codi_comarca: '33', comarca: 'Segrià', dens_2020: 150.2, dens_2024: 155.4 },
  { codi_comarca: '29', comarca: 'Priorat', dens_2020: 18.9, dens_2024: 18.6 },
  { codi_comarca: '39', comarca: "Val d'Aran", dens_2020: 15.8, dens_2024: 16.5 },
  { codi_comarca: '05', comarca: 'Alta Ribagorça', dens_2020: 9.1, dens_2024: 9.4 },
  { codi_comarca: '26', comarca: 'Pallars Sobirà', dens_2020: 5.0, dens_2024: 4.9 },
];

export const FIXTURE_DISPAR_MAPA: Resposta = {
  consulta_id: 'cq_dispar_mapa',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta: 'Contrast extrem de densitat de població entre comarques catalanes (2020 vs. 2024)',
  text_resposta:
    'La densitat del **Barcelonès** (**16.050,2 hab/km²**) supera en més de **3.200 vegades** la del **Pallars Sobirà** (**4,9 hab/km²**), posant a prova l’escala cromàtica de les dues capes comparatives.',
  audio_url: null,
  consulta: {
    sql: 'SELECT codi_comarca, comarca, dens_2020, dens_2024\nFROM v_densitat_comarques\nORDER BY dens_2024 DESC',
    explicacio:
      'He comparat la densitat de vuit comarques amb codi Idescat entre 2020 i 2024 cobrint els dos extrems del territori.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_dispar_mapa',
      tipus: 'mapa',
      titol: 'Densitat de població extrema per comarca (2020 vs. 2024)',
      subtitol: 'Ràtio >3.200:1 entre Barcelonès i Pallars Sobirà (dades dispars)',
      puntuacio: 0.96,
      motiu: 'Codis comarcals Idescat amb dues capes temporals i contrast territorial extrem',
      codificacio: {
        x: MAPA_COLS[1]!,
        y: [MAPA_COLS[2]!, MAPA_COLS[3]!],
        serie: null,
        mida: null,
        jerarquia: [],
      },
      opcions: { orientacio: 'vertical', apilat: false, ordre: 'desc', mode_mapa: 'comparativa' },
      dades: { columnes: MAPA_COLS, files: MAPA_FILES },
      geo: {
        nivell: 'comarca',
        camp_codi: 'codi_comarca',
        capes: [
          {
            camp_valor: 'dens_2020',
            etiqueta: 'Densitat 2020',
            unitat: 'hab/km²',
            valors: {
              '13': 15580.4,
              '11': 1692.1,
              '40': 1598.6,
              '33': 150.2,
              '29': 18.9,
              '39': 15.8,
              '05': 9.1,
              '26': 5.0,
            },
          },
          {
            camp_valor: 'dens_2024',
            etiqueta: 'Densitat 2024',
            unitat: 'hab/km²',
            valors: {
              '13': 16050.2,
              '11': 1740.8,
              '40': 1645.3,
              '33': 155.4,
              '29': 18.6,
              '39': 16.5,
              '05': 9.4,
              '26': 4.9,
            },
          },
        ],
        etiquetes: {
          '13': 'Barcelonès',
          '11': 'Baix Llobregat',
          '40': 'Vallès Occidental',
          '33': 'Segrià',
          '29': 'Priorat',
          '39': "Val d'Aran",
          '05': 'Alta Ribagorça',
          '26': 'Pallars Sobirà',
        },
      },
      mostreig: null,
    },
    alternatives: [
      {
        id: 'c_dispar_mapa_barres',
        tipus: 'barres_agrupades',
        titol: 'Densitat extrema per comarca (2020 vs. 2024)',
        subtitol: null,
        puntuacio: 0.76,
        motiu: 'Comparació numèrica directa entre tots dos anys per grup comarcal',
        codificacio: {
          x: MAPA_COLS[1]!,
          y: [MAPA_COLS[2]!, MAPA_COLS[3]!],
          serie: null,
          mida: null,
          jerarquia: [],
        },
        opcions: { orientacio: 'horitzontal', apilat: false, ordre: null, mode_mapa: null },
        dades: { columnes: MAPA_COLS, files: MAPA_FILES },
        geo: null,
        mostreig: null,
      },
    ],
  },
  taula: {
    columnes: MAPA_COLS,
    files: MAPA_FILES,
    files_totals: MAPA_FILES.length,
    truncada: false,
  },
  fonts: [FONT_PADRO],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 1090, sql: 11, grafic: 4 },
  creada: '2026-12-11T11:14:00Z',
};

// 16. TAULA: 15 files amb xifres extremes, negatius, decimals mínims, nulls i noms molt llargs.
const TAULA_COLS: Camp[] = [
  { camp: 'municipi', etiqueta: 'Municipi', tipus: 'text', unitat: null },
  { camp: 'comarca', etiqueta: 'Comarca', tipus: 'text', unitat: null },
  { camp: 'pressupost', etiqueta: 'Pressupost', tipus: 'enter', unitat: '€' },
  { camp: 'variacio', etiqueta: 'Variació', tipus: 'percentatge', unitat: '%' },
  { camp: 'densitat', etiqueta: 'Densitat', tipus: 'decimal', unitat: 'hab/km²' },
  { camp: 'deute_hab', etiqueta: 'Deute/hab', tipus: 'decimal', unitat: '€' },
];

const TAULA_FILES: Fila[] = [
  {
    municipi: 'Barcelona',
    comarca: 'Barcelonès',
    pressupost: 3806450000,
    variacio: 4.82,
    densitat: 16790.4,
    deute_hab: 742.15,
  },
  {
    municipi: 'Sant Jaume de Frontanyà',
    comarca: 'Berguedà',
    pressupost: 148200,
    variacio: -68.4,
    densitat: 1.18,
    deute_hab: 0,
  },
  {
    municipi: "L'Hospitalet de Llobregat",
    comarca: 'Barcelonès',
    pressupost: 342900000,
    variacio: 2.15,
    densitat: 22399.4,
    deute_hab: 318.4,
  },
  {
    municipi: 'Gisclareny',
    comarca: 'Berguedà',
    pressupost: 192400,
    variacio: -12.5,
    densitat: 0.77,
    deute_hab: null,
  },
  {
    municipi: 'Santa Coloma de Gramenet',
    comarca: 'Barcelonès',
    pressupost: 138400000,
    variacio: -0.45,
    densitat: 17314.7,
    deute_hab: 412.9,
  },
  {
    municipi: 'Castellfollit de la Roca',
    comarca: 'Garrotxa',
    pressupost: 1495000,
    variacio: 18.6,
    densitat: 1405.97,
    deute_hab: 89.03,
  },
  {
    municipi: 'Naut Aran',
    comarca: "Val d'Aran",
    pressupost: 14850000,
    variacio: 124.75,
    densitat: 7.51,
    deute_hab: 0.03,
  },
  {
    municipi: 'La Quar',
    comarca: 'Berguedà',
    pressupost: 215000,
    variacio: -31.2,
    densitat: 1.1,
    deute_hab: 0,
  },
  {
    municipi: 'Vandellòs i l’Hospitalet de l’Infant',
    comarca: 'Baix Camp',
    pressupost: 39200000,
    variacio: 0,
    densitat: 69.3,
    deute_hab: 15.2,
  },
  {
    municipi: 'Sant Quirze Safaja',
    comarca: 'Moianès',
    pressupost: 1120000,
    variacio: -5.08,
    densitat: 25.4,
    deute_hab: 1940.8,
  },
  {
    municipi: 'Santa Maria de Corcó (L’Esquirol)',
    comarca: 'Osona',
    pressupost: 3280000,
    variacio: 6.4,
    densitat: 37.8,
    deute_hab: null,
  },
  {
    municipi: 'Matadepera',
    comarca: 'Vallès Occidental',
    pressupost: 19840000,
    variacio: 11.9,
    densitat: 386.6,
    deute_hab: 22.5,
  },
  {
    municipi: 'Vallfogona de Riucorb',
    comarca: 'Conca de Barberà',
    pressupost: 384000,
    variacio: -42.1,
    densitat: 8.15,
    deute_hab: 0.01,
  },
  {
    municipi: 'Terrassa',
    comarca: 'Vallès Occidental',
    pressupost: 289500000,
    variacio: 3.74,
    densitat: 3257.9,
    deute_hab: 589.6,
  },
  {
    municipi: 'Alt Àneu',
    comarca: 'Pallars Sobirà',
    pressupost: 2410000,
    variacio: 87.3,
    densitat: 2.04,
    deute_hab: 0,
  },
];

export const FIXTURE_DISPAR_TAULA: Resposta = {
  consulta_id: 'cq_dispar_taula',
  conversa_id: 'cv_01',
  estat: 'ok',
  pregunta: 'Taula d’estrès amb xifres extremes, valors negatius, decimals mínims i noms llargs',
  text_resposta:
    'Aquesta **taula d’estrès** reuneix **15 municipis** amb pressupostos des de **148.200 €** fins a **3.806 milions €**, variacions entre **-68,4 %** i **+124,75 %**, valors nuls i denominacions municipals llargues per validar ordenació i filtratge local.',
  audio_url: null,
  consulta: {
    sql: 'SELECT municipi, comarca, pressupost, variacio, densitat, deute_hab\nFROM v_pressupost_municipal\nWHERE test_estres = true',
    explicacio:
      'He reunit registres amb magnituds extremes, zeros, negatius i valors buits per posar a prova la taula interactiva.',
    origen_explicacio: 'llm',
  },
  visualitzacio: {
    principal: {
      id: 'c_dispar_taula',
      tipus: 'taula',
      titol: 'Taula d’estrès municipal (valors extrems, nuls i noms llargs)',
      subtitol: 'Ordena o filtra localment per validar format numèric i truncat (dades dispars)',
      puntuacio: 0.9,
      motiu: 'Múltiples columnes heterogènies amb rangs extrems: vista tabular interactiva',
      codificacio: { x: null, y: [], serie: null, mida: null, jerarquia: [] },
      opcions: { orientacio: 'vertical', apilat: false, ordre: null, mode_mapa: null },
      dades: { columnes: TAULA_COLS, files: TAULA_FILES },
      geo: null,
      mostreig: null,
    },
    alternatives: [],
  },
  taula: {
    columnes: TAULA_COLS,
    files: TAULA_FILES,
    files_totals: TAULA_FILES.length,
    truncada: false,
  },
  fonts: [FONT_ECONOMIA, FONT_PADRO],
  aclariment: null,
  guio: null,
  informe_id: null,
  temps_ms: { llm: 900, sql: 10, grafic: 2 },
  creada: '2026-12-11T11:15:00Z',
};

export const FIXTURE_RESPOSTA_DISPAR_BY_TIPUS: Record<TipusGrafic, Resposta> = {
  barres: FIXTURE_DISPAR_BARRES,
  barres_agrupades: FIXTURE_DISPAR_BARRES_AGRUPADES,
  linia: FIXTURE_DISPAR_LINIA,
  area: FIXTURE_DISPAR_AREA,
  pastis: FIXTURE_DISPAR_PASTIS,
  dispersio: FIXTURE_DISPAR_DISPERSIO,
  bombolla: FIXTURE_DISPAR_BOMBOLLA,
  caixa: FIXTURE_DISPAR_CAIXA,
  histograma: FIXTURE_DISPAR_HISTOGRAMA,
  piramide: FIXTURE_DISPAR_PIRAMIDE,
  treemap: FIXTURE_DISPAR_TREEMAP,
  dendrograma: FIXTURE_DISPAR_DENDROGRAMA,
  marimekko: FIXTURE_DISPAR_MARIMEKKO,
  kpi: FIXTURE_DISPAR_KPI,
  mapa: FIXTURE_DISPAR_MAPA,
  taula: FIXTURE_DISPAR_TAULA,
};
