import type { ChartSpec, TipusGrafic } from '@/api/types';

import { buildArea } from './area';
import { buildBarres } from './barres';
import { buildBarresAgrupades } from './barres_agrupades';
import { buildBombolla } from './bombolla';
import { buildCaixa } from './caixa';
import { buildDendrograma } from './dendrograma';
import { buildDispersio } from './dispersio';
import { buildHistograma } from './histograma';
import { buildLinia } from './linia';
import { buildMarimekko } from './marimekko';
import { buildPastis } from './pastis';
import { buildPiramide } from './piramide';
import type { ChartBuilder, ChartFactoryContext, EChartsOption } from './shared';
import { buildTreemap } from './treemap';

// Registre complet dels 16 tipus del catàleg (docs/06-visualitzacio.md)
export type RendererKind = 'echarts' | 'kpi' | 'mapa' | 'taula';

export const RENDERER_BY_TIPUS: Record<TipusGrafic, RendererKind> = {
  barres: 'echarts',
  barres_agrupades: 'echarts',
  linia: 'echarts',
  area: 'echarts',
  pastis: 'echarts',
  dispersio: 'echarts',
  bombolla: 'echarts',
  caixa: 'echarts',
  histograma: 'echarts',
  piramide: 'echarts',
  treemap: 'echarts',
  dendrograma: 'echarts',
  marimekko: 'echarts',
  kpi: 'kpi',
  mapa: 'mapa',
  taula: 'taula',
};

const ECHARTS_BUILDERS: Partial<Record<TipusGrafic, ChartBuilder>> = {
  barres: buildBarres,
  barres_agrupades: buildBarresAgrupades,
  linia: buildLinia,
  area: buildArea,
  pastis: buildPastis,
  dispersio: buildDispersio,
  bombolla: buildBombolla,
  caixa: buildCaixa,
  histograma: buildHistograma,
  piramide: buildPiramide,
  treemap: buildTreemap,
  dendrograma: buildDendrograma,
  marimekko: buildMarimekko,
};

export function buildEChartsOption(
  spec: ChartSpec,
  ctx: ChartFactoryContext,
): EChartsOption | null {
  const builder = ECHARTS_BUILDERS[spec.tipus];
  if (!builder) return null;
  return builder(spec, ctx);
}
