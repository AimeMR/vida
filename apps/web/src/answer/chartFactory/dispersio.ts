import { formatValor } from '@/theme/format';

import {
  axisLabelNumeric,
  baseChartOption,
  baseTooltip,
  type ChartBuilder,
  getPrimaryX,
  getPrimaryY,
  toNumber,
} from './shared';

export const buildDispersio: ChartBuilder = (spec, ctx) => {
  const xCamp = getPrimaryX(spec);
  const yCamp = getPrimaryY(spec);
  const serieCamp = spec.codificacio.serie;
  const files = spec.dades.files;

  const groups = serieCamp
    ? Array.from(new Set(files.map((r) => String(r[serieCamp.camp] ?? '—'))))
    : [yCamp?.etiqueta ?? 'Dades'];

  const series = groups.map((group) => {
    const subset = serieCamp
      ? files.filter((r) => String(r[serieCamp.camp] ?? '—') === group)
      : files;
    return {
      name: group,
      type: 'scatter',
      symbolSize: 10,
      data: subset.map((r) => [
        xCamp ? toNumber(r[xCamp.camp]) : 0,
        yCamp ? toNumber(r[yCamp.camp]) : 0,
      ]),
    };
  });

  return {
    ...baseChartOption(ctx),
    legend: serieCamp ? { top: 0, textStyle: { color: ctx.palette.textSecondary } } : undefined,
    grid: { top: serieCamp ? 36 : 24, right: 24, bottom: 38, left: 24, containLabel: true },
    tooltip: {
      ...baseTooltip(ctx),
      trigger: 'item',
      formatter: (params: { seriesName: string; value: [number, number] }) =>
        `<strong>${params.seriesName}</strong><br/>${xCamp?.etiqueta ?? 'X'}: ${formatValor(params.value[0], xCamp)}<br/>${yCamp?.etiqueta ?? 'Y'}: ${formatValor(params.value[1], yCamp)}`,
    },
    xAxis: {
      type: 'value',
      scale: true,
      name: xCamp?.etiqueta,
      nameLocation: 'middle',
      nameGap: 24,
      splitLine: { lineStyle: { color: ctx.palette.borderGrid } },
      axisLabel: { color: ctx.palette.textSecondary, formatter: axisLabelNumeric(xCamp) },
    },
    yAxis: {
      type: 'value',
      scale: true,
      name: yCamp?.etiqueta,
      splitLine: { lineStyle: { color: ctx.palette.borderGrid } },
      axisLabel: { color: ctx.palette.textSecondary, formatter: axisLabelNumeric(yCamp) },
    },
    series,
  };
};
