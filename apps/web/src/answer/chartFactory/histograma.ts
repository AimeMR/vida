import { formatDecimal, formatEnter } from '@/theme/format';

import {
  axisLabelNumeric,
  baseChartOption,
  baseTooltip,
  type ChartBuilder,
  getPrimaryY,
  toNumber,
} from './shared';

// D27: els intervals (interval_inici, interval_fi, freq) venen del backend.
export const buildHistograma: ChartBuilder = (spec, ctx) => {
  const xCamp = spec.codificacio.x;
  const yCamp = getPrimaryY(spec);
  const files = spec.dades.files;

  const formatEdge = (val: unknown) => {
    const n = toNumber(val);
    return xCamp?.tipus === 'enter' ? formatEnter(n) : formatDecimal(n);
  };

  const labels = files.map(
    (r) => `${formatEdge(r['interval_inici'])}–${formatEdge(r['interval_fi'])}`,
  );
  const freqs = files.map((r) => toNumber(r['freq']));

  return {
    ...baseChartOption(ctx),
    grid: { top: 20, right: 20, bottom: 36, left: 20, containLabel: true },
    tooltip: {
      ...baseTooltip(ctx),
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      valueFormatter: (val: unknown) =>
        typeof val === 'number'
          ? `${formatEnter(val)}${yCamp?.unitat ? ` ${yCamp.unitat}` : ''}`
          : String(val ?? ''),
    },
    xAxis: {
      type: 'category',
      data: labels,
      axisLine: { lineStyle: { color: ctx.palette.borderSubtle } },
      axisLabel: { color: ctx.palette.textSecondary, rotate: labels.length > 6 ? 20 : 0 },
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: ctx.palette.borderGrid } },
      axisLabel: { color: ctx.palette.textSecondary, formatter: axisLabelNumeric(yCamp) },
    },
    series: [
      {
        name: yCamp?.etiqueta ?? 'Freqüència',
        type: 'bar',
        barGap: '0%',
        barCategoryGap: '4%',
        itemStyle: {
          borderRadius: [6, 6, 0, 0],
        },
        data: freqs,
      },
    ],
  };
};
