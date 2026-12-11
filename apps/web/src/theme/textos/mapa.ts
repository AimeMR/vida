// Textos del mapa (Aimé, P11).

export const TEXTOS_MAPA = {
  modes: {
    coropleta: 'Normal',
    extrusio: 'Relleu 3D',
    calor: 'Calor',
    comparativa: 'Comparativa',
  },
  nivells: {
    comarca: 'Comarques de Catalunya',
    municipi: 'Municipis de Catalunya',
  },
  capes: {
    catalunya_comarques: 'Comarques de Catalunya',
    catalunya_municipis: 'Municipis de Catalunya',
    espanya_ccaa: "Comunitats autònomes d'Espanya",
    espanya_provincies: "Províncies d'Espanya",
    espanya_comarques: "Comarques d'Espanya",
    espanya_municipis: "Municipis d'Espanya",
  },
  nivellsCurts: {
    catalunya_comarques: 'Comarques',
    catalunya_municipis: 'Municipis',
    espanya_ccaa: 'CC. AA.',
    espanya_provincies: 'Províncies',
    espanya_comarques: 'Comarques',
    espanya_municipis: 'Municipis',
  },
  ambits: {
    catalunya: 'Catalunya',
    espanya: 'Espanya',
  },
  enquadraments: {
    estat: "Tot l'Estat",
    peninsula: 'Península i Balears',
    canaries: 'Canàries',
    ceuta_melilla: 'Ceuta i Melilla',
  },
  controls: {
    reenquadra: 'Reenquadra el mapa als límits del territori',
    reenquadraCurt: 'Reenquadra',
    ambitAria: 'Àmbit territorial del mapa',
    nivellAria: 'Nivell territorial del mapa',
    enquadramentAria: 'Enquadrament ràpid del territori espanyol',
  },
  carregant: 'Carregant el mapa…',
  errorGeometria: 'No s’ha pogut carregar el mapa. Es mostren els valors en una llista.',
  senseGeo: 'Aquesta resposta no té dades territorials.',
  senseValor: 'Sense dada',
  senseDadesAmbit:
    'Aquesta consulta té dades de comarques catalanes; vista cartogràfica estatal sense valors assignats.',
  llegendaCalor: 'Intensitat de calor',
  llegendaRelleu: 'Degradat de relleu',
  notaCanaries: 'Illes Canàries aproximades per facilitar la lectura',
  font: 'Límits: ICGC',
  fonts: {
    catalunya: 'Límits: ICGC',
    espanya: 'Límits: IGN / INE',
  },
} as const;
