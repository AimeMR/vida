import {
  axisLabelNumeric,
  baseChartOption,
  baseTooltip,
  type ChartBuilder,
  formatTooltipValue,
  getPrimaryX,
  getPrimaryY,
  sortRowsByOption,
  toNumber,
} from './shared';

export const buildBarres: ChartBuilder = (spec, ctx) => {
  const xCamp = getPrimaryX(spec);
  const yCamp = getPrimaryY(spec);
  const horizontal = spec.opcions?.orientacio === 'horitzontal';

  const rows = sortRowsByOption(spec.dades.files, yCamp?.camp, spec.opcions?.ordre);
  const ordered = horizontal ? [...rows].reverse() : rows;

  const categories = ordered.map((r) => String(xCamp ? (r[xCamp.camp] ?? '—') : '—'));
  const values = ordered.map((r) => (yCamp ? toNumber(r[yCamp.camp]) : 0));

  const categoryAxis = {
    type: 'category' as const,
    data: categories,
    axisLine: { lineStyle: { color: ctx.palette.borderSubtle } },
    axisLabel: { color: ctx.palette.textSecondary },
  };

  const valueAxis = {
    type: 'value' as const,
    splitLine: { lineStyle: { color: ctx.palette.borderGrid } },
    axisLabel: {
      color: ctx.palette.textSecondary,
      formatter: axisLabelNumeric(yCamp),
    },
  };

  return {
    ...baseChartOption(ctx),
    grid: { top: 20, right: 24, bottom: 28, left: 20, containLabel: true },
    tooltip: {
      ...baseTooltip(ctx),
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      valueFormatter: (val: unknown) => formatTooltipValue(val, yCamp),
    },
    xAxis: horizontal ? valueAxis : categoryAxis,
    yAxis: horizontal ? categoryAxis : valueAxis,
    series: [
      {
        name: yCamp?.etiqueta ?? '',
        type: 'bar',
        data: values,
        barMaxWidth: 32,
        itemStyle: {
          borderRadius: horizontal ? [0, 8, 8, 0] : [8, 8, 0, 0],
        },
      },
    ],
  };
};
