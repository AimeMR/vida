import {
  axisLabelNumeric,
  baseChartOption,
  baseTooltip,
  type ChartBuilder,
  computeStaggerTiming,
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

  const totalBars = categories.length;
  const timing = computeStaggerTiming(totalBars);
  const maxLabelLen = categories.reduce((max, label) => Math.max(max, label.length), 0);
  const rotateVerticalLabels = !horizontal && (totalBars > 7 || maxLabelLen > 14);

  const categoryAxis = {
    type: 'category' as const,
    data: categories,
    axisLine: { lineStyle: { color: ctx.palette.borderSubtle } },
    axisLabel: horizontal
      ? {
          color: ctx.palette.textSecondary,
          width: 155,
          overflow: 'truncate' as const,
        }
      : {
          color: ctx.palette.textSecondary,
          interval: 0,
          rotate: rotateVerticalLabels ? 28 : 0,
          width: rotateVerticalLabels ? 112 : undefined,
          overflow: 'truncate' as const,
        },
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
    animation: true,
    grid: {
      top: 20,
      right: 24,
      bottom: rotateVerticalLabels ? 36 : 28,
      left: 20,
      containLabel: true,
    },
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
        animation: true,
        animationEasing: 'cubicOut',
        animationDuration: timing.duration,
        animationDelay: (idx: number) => timing.delayFor(horizontal ? totalBars - 1 - idx : idx),
        animationDurationUpdate: 300,
        animationEasingUpdate: 'cubicOut',
      },
    ],
  };
};
