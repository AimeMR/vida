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

  vizSelector: {
    automatic: 'Gràfic automàtic',
    etiqueta: 'Tipus de gràfic',
  },

  fontSelector: {
    totes: 'Totes les fonts',
    etiqueta: 'Font de dades',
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
    provaPreguntes: 'Pots provar alguna d’aquestes preguntes:',
  },

  errors: {
    generic: 'Hi ha hagut un error en processar la consulta.',
    reintentar: 'Torna-ho a provar o toca l’orbe.',
  },

  tanca: 'Tanca',
} as const;
