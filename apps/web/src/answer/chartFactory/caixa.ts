import { formatValor } from '@/theme/format';

import {
  axisLabelNumeric,
  baseChartOption,
  baseTooltip,
  type ChartBuilder,
  getPrimaryY,
  toNumber,
} from './shared';

// D27: els 5 valors (min, q1, mediana, q3, max) arriben precalculats del backend.
export const buildCaixa: ChartBuilder = (spec, ctx) => {
  const yCamp = getPrimaryY(spec);
  const files = spec.dades.files;
  const groups = files.map((r) => String(r['grup'] ?? '—'));
  const boxData = files.map((r) => [
    toNumber(r['min']),
    toNumber(r['q1']),
    toNumber(r['mediana']),
    toNumber(r['q3']),
    toNumber(r['max']),
  ]);

  return {
    ...baseChartOption(ctx),
    grid: { top: 24, right: 24, bottom: 28, left: 20, containLabel: true },
    tooltip: {
      ...baseTooltip(ctx),
      trigger: 'item',
      formatter: (params: { name: string; value: number[] }) => {
        const [, min, q1, med, q3, max] = params.value;
        return [
          `<strong>${params.name}</strong>`,
          `Màx: ${formatValor(max ?? 0, yCamp)}`,
          `Q3: ${formatValor(q3 ?? 0, yCamp)}`,
          `Mediana: ${formatValor(med ?? 0, yCamp)}`,
          `Q1: ${formatValor(q1 ?? 0, yCamp)}`,
          `Mín: ${formatValor(min ?? 0, yCamp)}`,
        ].join('<br/>');
      },
    },
    xAxis: {
      type: 'category',
      data: groups,
      axisLine: { lineStyle: { color: ctx.palette.borderSubtle } },
      axisLabel: { color: ctx.palette.textSecondary },
    },
    yAxis: {
      type: 'value',
      scale: true,
      splitLine: { lineStyle: { color: ctx.palette.borderGrid } },
      axisLabel: { color: ctx.palette.textSecondary, formatter: axisLabelNumeric(yCamp) },
    },
    series: [
      {
        name: yCamp?.etiqueta ?? '',
        type: 'boxplot',
        data: boxData,
        itemStyle: {
          color: ctx.palette.series[0],
          borderColor: ctx.palette.textPrimary,
          borderWidth: 1.5,
        },
      },
    ],
  };
};
