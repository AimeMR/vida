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

export const buildBombolla: ChartBuilder = (spec, ctx) => {
  const xCamp = getPrimaryX(spec);
  const yCamp = getPrimaryY(spec);
  const midaCamp = spec.codificacio.mida;
  const labelCamp = spec.dades.columnes.find((c) => c.tipus === 'text');
  const files = spec.dades.files;

  const sizes = files.map((r) => (midaCamp ? Math.abs(toNumber(r[midaCamp.camp])) : 1));
  const maxSize = Math.max(...sizes, 1);

  return {
    ...baseChartOption(ctx),
    grid: { top: 28, right: 28, bottom: 38, left: 24, containLabel: true },
    tooltip: {
      ...baseTooltip(ctx),
      trigger: 'item',
      formatter: (params: { value: [number, number, number, string] }) => {
        const [x, y, m, label] = params.value;
        return `<strong>${label}</strong><br/>${xCamp?.etiqueta ?? 'X'}: ${formatValor(x, xCamp)}<br/>${yCamp?.etiqueta ?? 'Y'}: ${formatValor(y, yCamp)}<br/>${midaCamp?.etiqueta ?? 'Mida'}: ${formatValor(m, midaCamp)}`;
      },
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
    series: [
      {
        type: 'scatter',
        symbolSize: (val: [number, number, number]) =>
          12 + Math.sqrt(Math.max(val[2], 0) / maxSize) * 34,
        itemStyle: { opacity: 0.8 },
        data: files.map((r) => [
          xCamp ? toNumber(r[xCamp.camp]) : 0,
          yCamp ? toNumber(r[yCamp.camp]) : 0,
          midaCamp ? toNumber(r[midaCamp.camp]) : 1,
          labelCamp ? String(r[labelCamp.camp] ?? '') : '',
        ]),
      },
    ],
  };
};
