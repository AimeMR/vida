import { formatCompacte, formatEnter } from '@/theme/format';

import { baseChartOption, baseTooltip, type ChartBuilder, toNumber } from './shared';

// Piràmide d'edats: homes en negatiu, dones en positiu; Math.abs només a etiquetes i tooltips.
export const buildPiramide: ChartBuilder = (spec, ctx) => {
  const files = spec.dades.files;
  const groups = files.map((r) => String(r['grup_edat'] ?? '—'));
  const homes = files.map((r) => {
    const v = toNumber(r['homes']);
    return v > 0 ? -v : v;
  });
  const dones = files.map((r) => Math.abs(toNumber(r['dones'])));

  return {
    ...baseChartOption(ctx),
    legend: {
      top: 0,
      textStyle: { color: ctx.palette.textSecondary },
    },
    grid: { top: 36, right: 24, bottom: 24, left: 24, containLabel: true },
    tooltip: {
      ...baseTooltip(ctx),
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: Array<{ axisValue: string; seriesName: string; value: number }>) => {
        const title = params[0]?.axisValue ?? '';
        const rows = params.map(
          (p) => `${p.seriesName}: <strong>${formatEnter(Math.abs(p.value))}</strong>`,
        );
        return [`<strong>${title}</strong>`, ...rows].join('<br/>');
      },
    },
    xAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: ctx.palette.borderGrid } },
      axisLabel: {
        color: ctx.palette.textSecondary,
        formatter: (val: number) => formatCompacte(Math.abs(val)),
      },
    },
    yAxis: {
      type: 'category',
      axisTick: { show: false },
      axisLine: { lineStyle: { color: ctx.palette.borderSubtle } },
      axisLabel: { color: ctx.palette.textSecondary },
      data: groups,
    },
    series: [
      {
        name: 'Homes',
        type: 'bar',
        stack: 'piramide',
        data: homes,
        itemStyle: { color: ctx.palette.series[1], borderRadius: [6, 0, 0, 6] },
      },
      {
        name: 'Dones',
        type: 'bar',
        stack: 'piramide',
        data: dones,
        itemStyle: { color: ctx.palette.series[2], borderRadius: [0, 6, 6, 0] },
      },
    ],
  };
};
