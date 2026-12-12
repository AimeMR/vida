import type { Camp, Resposta, TipusGrafic } from '@/api/types';

export const MAX_ICONES_HISTORIAL = 3;

const TIPUS_MESURA = new Set<Camp['tipus']>(['enter', 'decimal', 'percentatge']);

function esColumnaMesura(camp: Camp): boolean {
  if (!TIPUS_MESURA.has(camp.tipus)) return false;
  const nom = camp.camp.toLowerCase();
  return nom !== 'any' && nom !== 'periode' && !nom.startsWith('codi_');
}

/**
 * Detecta respostes `ok` d'una única xifra (1 fila i 1 sola mesura numèrica, sense gràfics
 * alternatius reals ni múltiples nivells) o purament informatives (sense visualització ni taula)
 * per mostrar-les en mode només text: sense caixa gràfica ni fila d'exportació.
 */
export function esRespostaNomesText(resposta: Resposta): boolean {
  if (resposta.estat !== 'ok') return false;

  const viz = resposta.visualitzacio;
  const taula = resposta.taula;

  if (!viz && !taula) return true;

  if (viz?.per_nivell && viz.per_nivell.length >= 2) {
    return false;
  }

  if (viz) {
    const totsSpecs = [viz.principal, ...viz.alternatives];
    if (totsSpecs.some((spec) => spec.tipus !== 'kpi' && spec.tipus !== 'taula')) {
      return false;
    }
  }

  if (taula && (taula.files.length !== 1 || taula.files_totals !== 1)) {
    return false;
  }

  if (viz?.principal.tipus === 'kpi') {
    const spec = viz.principal;
    if (spec.dades.files.length !== 1) return false;
    const mesuresKpi =
      spec.codificacio.y && spec.codificacio.y.length > 0
        ? spec.codificacio.y.filter(esColumnaMesura)
        : spec.dades.columnes.filter(esColumnaMesura);
    return mesuresKpi.length === 1;
  }

  const dadesTaula = taula ?? viz?.principal.dades;
  if (!dadesTaula || dadesTaula.files.length !== 1) return false;
  return dadesTaula.columnes.filter(esColumnaMesura).length === 1;
}

/**
 * Indica si una resposta té un gràfic, mapa o KPI multi-mesura que ha d'aparèixer a la
 * pestanya «Gràfics» i als icones de l'historial (exclou estats especials, mode només text
 * i respostes de taula pura).
 */
export function esRespostaAmbGrafic(resposta: Resposta): boolean {
  if (resposta.estat !== 'ok') return false;
  if (esRespostaNomesText(resposta)) return false;

  const principal = resposta.visualitzacio?.principal;
  if (!principal) return false;
  return principal.tipus !== 'taula';
}

export function extreureRespostesAmbGrafic(respostes: readonly Resposta[]): Resposta[] {
  return respostes.filter(esRespostaAmbGrafic);
}

/**
 * Retorna els tipus únics de gràfic presents a la conversa en ordre d'aparició,
 * fent servir exactament el mateix criteri que la pestanya «Gràfics».
 */
export function extreureTipusGrafics(respostes: readonly Resposta[]): TipusGrafic[] {
  const vistos = new Set<TipusGrafic>();
  const resultat: TipusGrafic[] = [];

  for (const resposta of respostes) {
    if (!esRespostaAmbGrafic(resposta)) continue;
    const tipus = resposta.visualitzacio?.principal.tipus;
    if (!tipus || tipus === 'taula' || vistos.has(tipus)) continue;
    vistos.add(tipus);
    resultat.push(tipus);
  }

  return resultat;
}
