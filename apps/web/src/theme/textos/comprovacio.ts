import type { Veredicte } from '@/api/types';

/** Textos del modo comprobador (A29, `docs/23` §7). */
export const TEXTOS_COMPROVACIO = {
  veredicte: {
    cert: 'És correcte',
    aproximat: 'És aproximat',
    fals: 'No és correcte',
    no_comprovable: 'No ho puc comprovar',
  } satisfies Record<Veredicte, string>,
  dit: 'Dit',
  real: 'Real',
  vegades: 'vegades',
  punts: 'punts',
  font: 'Font',
  boto: 'Comprova-ho',
  botoTooltip: 'Comprova si una afirmació sobre dades és certa',
  placeholder: 'Escriu una afirmació per comprovar (p. ex. «Barcelona té 2 milions d’habitants»)…',
};
