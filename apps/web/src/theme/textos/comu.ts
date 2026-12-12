import type { TipusGrafic } from '@/api/types';

export const TEXTOS_COMU = {
  marca: 'VIDA',
  subtitolMarca: 'Visualització Intel·ligent de Dades Analítiques',
  benvinguda: 'Pregunta sobre dades obertes i cartografia de Catalunya.',
  novaConversa: 'Nova conversa',
  envia: 'Envia',
  placeholderPregunta: 'Escriu una pregunta sobre dades de Catalunya…',
  processantDefecte: 'Processant la consulta…',
  modeMocksBadge: 'Mode mostra',
  modeMocksTooltip: 'Mode mostra local sense connexió a la API (VITE_USE_MOCKS=true)',

  connexio: {
    apiReal: 'API real',
    apiFakes: 'API amb fakes',
    degradat: 'Degradat',
    senseConnexio: 'Sense connexió',
    comprovant: 'Comprovant…',
    senseConnexioTooltip: 'La API no respon a /api/v1/salut',
    modelsTitol: 'Models Aina',
    fakesTitol: 'Ports en fake',
    estatModel: {
      ok: 'ok',
      degradat: 'degradat',
      caigut: 'caigut',
    },
  },

  veuToggle: {
    activa: 'Veu activa',
    silenciada: 'Veu silenciada',
    tooltipActiva: 'Resposta per veu activada (fes clic per silenciar)',
    tooltipSilenciada: 'Resposta per veu desactivada (fes clic per activar)',
  },

  temaToggle: {
    canviarAFosc: 'Canvia a mode fosc',
    canviarAClar: 'Canvia a mode clar',
  },

  vizSelector: {
    automatic: 'Gràfic automàtic',
    etiqueta: 'Tipus de gràfic',
  },

  fontSelector: {
    totes: 'Totes les fonts',
    etiqueta: 'Font de dades',
  },

  nivellsSelector: {
    etiqueta: 'Nivells',
    pregunta: 'Pregunta’m',
    nomesDemanat: 'Només el que demano',
    tooltip: 'Tria si VIDA t’ha de preguntar quins nivells vols veure quan n’hi ha més d’un',
  },

  nivells: {
    titolAclariment: 'Quins nivells vols veure?',
    etiquetaDemanat: 'demanat',
    botoConsultar: 'Consultar',
    botoNomesDemanat: 'Només el que he demanat',
    recordarConversa: 'Recorda-ho en aquesta conversa',
    tambeDisponible: 'També disponible:',
    afegirPrefix: 'Afegeix',
  },

  graficsConversa: {
    pestanyaXat: 'Xat',
    pestanyaGrafics: 'Gràfics',
    veureAlXat: 'Veure al xat',
    buitTitol: 'Aquesta conversa encara no té cap gràfic',
    buitDescripcio:
      'Les visualitzacions, mapes i indicadors que es generin al xat apareixeran agrupats aquí.',
    tornaAlXat: 'Torna al xat',
    tambeTipus: 'També:',
    resumComptador: (n: number) =>
      n === 1 ? '1 gràfic en aquesta conversa' : `${n} gràfics en aquesta conversa`,
  },

  tipusGrafic: {
    barres: 'Barres',
    barres_agrupades: 'Barres agrupades',
    linia: 'Línia',
    area: 'Àrea',
    pastis: 'Pastís',
    dispersio: 'Dispersió',
    bombolla: 'Bombolles',
    caixa: 'Diagrama de caixa',
    histograma: 'Histograma',
    piramide: 'Piràmide',
    treemap: 'Treemap',
    dendrograma: 'Dendrograma',
    marimekko: 'Marimekko',
    kpi: 'KPI',
    mapa: 'Mapa',
    taula: 'Taula',
  } satisfies Record<TipusGrafic, string>,

  switcher: {
    veureDreta: 'Veure a la dreta',
    pantallaCompleta: 'Pantalla completa',
    descarregarPng: 'PNG',
    descarregarSvg: 'SVG',
    mostreigEtiqueta: (enviades: number, originals: number) =>
      `Mostra: ${enviades} de ${originals} files`,
    tancaPanell: 'Tanca el panell',
    orientacioVertical: 'vertical',
    orientacioHoritzontal: 'horitzontal',
    apilat: 'apilades',
    agrupat: 'agrupades',
    ordreOriginal: 'ordre mixt',
    perSerie: 'per sèrie',
    unaSerie: '1 sèrie',
    multiSeries: (n: number) => `${n} sèries`,
  },

  grafic: {
    maxim: 'Màxim',
    minim: 'Mínim',
    resta: 'Resta',
    total: 'Total',
    homes: 'Homes',
    dones: 'Dones',
    posicio: (pos: number, total: number) => `#${pos} de ${total}`,
  },

  taula: {
    titol: 'Taula de dades',
    cercaPlaceholder: 'Filtra les files en local…',
    senseResultats: 'Cap fila coincideix amb el filtre.',
    filesTotals: (mostrades: number, totals: number) => `${mostrades} de ${totals} files`,
    truncadaAvis: 'Resultat truncat a 2.000 files; descarrega el fitxer per veure-ho tot.',
  },

  explainer: {
    titol: 'Com s’ha obtingut',
    enParaules: 'En paraules',
    sql: 'SQL',
    copiarSql: 'Copia SQL',
    copiat: 'Copiat',
  },

  fonts: {
    etiqueta: 'Fonts oficials',
    actualitzat: 'Actualitzat:',
  },

  estatsEspecials: {
    aclarimentTitol: 'Pots concretar la consulta?',
    foraAbastTitol: 'Fora de l’abast del catàleg',
    senseDadesTitol: 'Sense dades per a aquesta cerca',
    bloquejadaTitol: 'Consulta bloquejada per seguretat',
    bloquejadaDescripcio:
      'La guarda de seguretat ha aturat aquesta petició. Pots provar alguna d’aquestes preguntes:',
    provaPreguntes: 'Pots provar alguna d’aquestes preguntes:',
  },

  errors: {
    generic: 'Hi ha hagut un error en processar la consulta.',
    reintentar: 'Torna-ho a provar o toca l’orbe.',
  },

  tanca: 'Tanca',

  devtool: {
    boto: 'Simulador (16)',
    botoTooltip: 'Simula una consulta per a cadascun dels 16 tipus de gràfic (mode mostra)',
    titol: 'Simulador de gràfics',
    subtitol: 'Tria un tipus per enviar la pregunta al xat i rebre el gràfic simulat.',
    enCurs: 'Simulant…',
    provats: (n: number, total: number) => `${n}/${total} provats`,
    preguntes: {
      barres: 'Quins són els municipis més poblats del Vallès Occidental?',
      barres_agrupades:
        "Compara l'ocupació per sector econòmic a les quatre demarcacions catalanes",
      linia: 'Evolució de la població de Catalunya els darrers anys',
      area: 'Evolució de la generació elèctrica renovable a Catalunya per font (2018–2024)',
      pastis: 'Quina és la distribució dels habitatges principals segons el règim de tinença?',
      dispersio: "Quina relació hi ha entre la renda disponible i l'esperança de vida per comarca?",
      bombolla:
        "Relaciona renda disponible, taxa d'activitat i població dels grans municipis catalans",
      caixa:
        'Compara la distribució de la renda disponible per àmbit territorial en diagrama de caixa',
      histograma: 'Distribució de la renda disponible per municipi a Catalunya',
      piramide: "Piràmide d'edats de Terrassa",
      treemap: 'Mostra el pes de la població per demarcació i comarca en un treemap',
      dendrograma: 'Estructura territorial de Catalunya: demarcacions, comarques i capitals',
      marimekko: 'Distribució de pernoctacions turístiques per marca turística i procedència',
      kpi: 'Quines són les grans xifres demogràfiques actuals de Catalunya?',
      mapa: "Compara l'atur per comarques entre 2023 i 2024",
      taula: "Mostra la taula completa d'indicadors socioeconòmics de les capitals de comarca",
    } satisfies Record<TipusGrafic, string>,
    mapesTitol: 'Mapes complets (Catalunya i Espanya)',
    mapesPresets: [
      {
        id: 'cat_comarques',
        etiqueta: 'Catalunya · Comarques',
        detall: '43/43 completes',
        pregunta: "Compara l'atur per comarques entre 2023 i 2024",
      },
      {
        id: 'cat_municipis',
        etiqueta: 'Catalunya · Municipis',
        detall: '133 municipis Idescat',
        pregunta: 'Mostra la renda disponible per municipis de Catalunya al mapa',
      },
      {
        id: 'esp_comarques',
        etiqueta: 'Espanya · Comarques',
        detall: '334/334 · Relleu 3D',
        pregunta: "Mostra la renda per comarques d'Espanya en relleu 3D",
      },
      {
        id: 'esp_provincies',
        etiqueta: 'Espanya · Províncies',
        detall: '52/52 · Comparativa',
        pregunta: "Compara la taxa d'ocupació per províncies d'Espanya entre 2020 i 2024",
      },
      {
        id: 'esp_ccaa',
        etiqueta: 'Espanya · CC. AA.',
        detall: '19/19 · PIB/hab',
        pregunta: "Mostra el PIB per càpita per comunitats autònomes d'Espanya",
      },
    ],
  },

  devtoolDispar: {
    boto: 'Dades dispars (16)',
    botoTooltip:
      'Simula consultes amb valors molt extrems i dispars per validar escales, etiquetes i animacions (mode mostra)',
    titol: 'Simulador de dades dispars',
    subtitol:
      'Ordres de magnitud extrems, outliers i canvis bruscos. Pots clicar qualsevol tipus tants cops com vulguis per repetir l’animació.',
    enCurs: 'Simulant…',
    repetirUltim: 'Repeteix l’últim',
    provats: (n: number, total: number) => `${n}/${total} provats`,
    preguntes: {
      barres:
        'Compara la població extrema entre Barcelona i els micropobles més petits de Catalunya',
      barres_agrupades:
        'Compara la producció sectorial extrema entre comarques metropolitanes, agrícoles i pirinenques',
      linia:
        'Evolució mensual extrema de demanda hídrica, regadiu i cabals ecològics a Catalunya (18 mesos)',
      area: 'Transició energètica extrema a Catalunya: desplomament del cicle combinat i auge solar (2012–2025)',
      pastis:
        'Concentració poblacional extrema entre l’Àrea Metropolitana i les comarques pirinenques',
      dispersio: 'Densitat de població extrema i preu mitjà del sòl per comarca amb valors atípics',
      bombolla:
        'Contrast extrem de renda, activitat i població entre grans ciutats i micropobles catalans',
      caixa:
        'Dispersió extrema i valors atípics del preu de lloguer municipal per àmbit territorial',
      histograma:
        'Distribució fortament asimètrica de la població municipal a Catalunya (amb cua extrema)',
      piramide: 'Piràmide d’edats molt desequilibrada de municipis rurals envellits del Pirineu',
      treemap: 'Jerarquia molt desbalancejada del pressupost municipal per demarcació i comarca',
      dendrograma:
        'Arbre territorial asimètric: macrobranca metropolitana enfront de micropobles del Pirineu',
      marimekko:
        'Contrast extrem de pernoctacions turístiques: domini absolut de Barcelona enfront de marques petites',
      kpi: 'Indicadors extrems de pressupost agregat, caiguda interanual i ràtio mínima territorial',
      mapa: 'Contrast extrem de densitat de població entre comarques catalanes (2020 vs. 2024)',
      taula: 'Taula d’estrès amb xifres extremes, valors negatius, decimals mínims i noms llargs',
    } satisfies Record<TipusGrafic, string>,
    mapesTitol: 'Mapes dispars (Catalunya i Espanya)',
    mapesPresets: [
      {
        id: 'dispar_cat_comarques',
        etiqueta: 'Catalunya · Comarques',
        detall: '43/43 · Ràtio 3.200:1',
        pregunta:
          'Contrast extrem de densitat de població entre comarques catalanes (2020 vs. 2024)',
      },
      {
        id: 'dispar_esp_comarques',
        etiqueta: 'Espanya · Comarques',
        detall: '334/334 · Relleu 3D',
        pregunta: "Contrast extrem de densitat per comarques d'Espanya en relleu 3D",
      },
      {
        id: 'dispar_esp_provincies',
        etiqueta: 'Espanya · Províncies',
        detall: '52/52 · Comparativa',
        pregunta: "Contrast extrem de densitat per províncies d'Espanya (2020 vs. 2024)",
      },
      {
        id: 'dispar_esp_municipis',
        etiqueta: 'Espanya · Municipis',
        detall: '178 municipis · 52 prov.',
        pregunta:
          "Contrast poblacional extrem entre municipis d'Espanya (capitals, illes i micropobles)",
      },
    ],
  },
} as const;
