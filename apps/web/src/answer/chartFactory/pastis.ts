import { formatPercentatge, formatValor } from '@/theme/format';

import {
  baseChartOption,
  baseTooltip,
  type ChartBuilder,
  getPrimaryX,
  getPrimaryY,
  sortRowsByOption,
  toNumber,
} from './shared';

export const buildPastis: ChartBuilder = (spec, ctx) => {
  const xCamp = getPrimaryX(spec);
  const yCamp = getPrimaryY(spec);
  const rows = sortRowsByOption(spec.dades.files, yCamp?.camp, spec.opcions?.ordre ?? 'desc');

  const data = rows.map((row) => ({
    name: String(xCamp ? (row[xCamp.camp] ?? '—') : '—'),
    value: yCamp ? toNumber(row[yCamp.camp]) : 0,
  }));

  const total = data.reduce((acc, item) => acc + item.value, 0);

  return {
    ...baseChartOption(ctx),
    legend: {
      bottom: 0,
      type: 'scroll',
      textStyle: { color: ctx.palette.textSecondary },
    },
    tooltip: {
      ...baseTooltip(ctx),
      trigger: 'item',
      formatter: (params: { name: string; value: number }) => {
        const pct = total > 0 ? (params.value / total) * 100 : 0;
        return `<strong>${params.name}</strong><br/>${formatValor(params.value, yCamp)} (${formatPercentatge(pct)})`;
      },
    },
    series: [
      {
        name: yCamp?.etiqueta ?? '',
        type: 'pie',
        radius: ['42%', '70%'],
        center: ['50%', '45%'],
        itemStyle: {
          borderRadius: 8,
          borderColor: ctx.palette.surface,
          borderWidth: 2,
        },
        label: {
          color: ctx.palette.textPrimary,
          formatter: (params: { name: string; percent: number }) =>
            `${params.name} (${formatPercentatge(params.percent)})`,
        },
        data,
      },
    ],
  };
};
