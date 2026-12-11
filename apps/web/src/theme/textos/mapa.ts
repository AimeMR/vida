// Esquelet P2 (dueño: Aimé — P11 Mapes).

export const TEXTOS_MAPA = {
  modes: {
    coropleta: 'Coropleta',
    extrusio: 'Extrusió 3D',
    calor: 'Calor',
    comparativa: 'Comparativa',
  },
  nivells: {
    comarca: 'Comarques de Catalunya',
    municipi: 'Municipis de Catalunya',
  },
  geometriaPendent:
    'Geometria TopoJSON local pendent d’ingesta (`public/geo/`). Es mostren els valors territorials per capa.',
  senseValor: 'Sense dada',
} as const;
