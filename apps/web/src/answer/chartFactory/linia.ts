import {
  axisLabelNumeric,
  baseChartOption,
  baseTooltip,
  type ChartBuilder,
  formatTooltipValue,
  getPrimaryX,
  getPrimaryY,
  toNumber,
} from './shared';

export function buildTemporalSeriesOption(
  spec: Parameters<ChartBuilder>[0],
  ctx: Parameters<ChartBuilder>[1],
  asArea: boolean,
) {
  const xCamp = getPrimaryX(spec);
  const yCamps = spec.codificacio.y ?? [];
  const serieCamp = spec.codificacio.serie;
  const files = spec.dades.files;
  const apilat = asArea || Boolean(spec.opcions?.apilat);

  const xValues = Array.from(
    new Set(files.map((r) => String(xCamp ? (r[xCamp.camp] ?? '—') : '—'))),
  );

  let series: Array<Record<string, unknown>> = [];

  if (serieCamp && yCamps[0]) {
    const yCamp = yCamps[0];
    const groups = Array.from(new Set(files.map((r) => String(r[serieCamp.camp] ?? '—'))));
    series = groups.map((groupName) => ({
      name: groupName,
      type: 'line',
      smooth: 0.25,
      symbolSize: 6,
      stack: apilat ? 'total' : undefined,
      areaStyle: asArea ? { opacity: 0.28 } : undefined,
      data: xValues.map((x) => {
        const match = files.find(
          (r) =>
            String(r[xCamp!.camp] ?? '—') === x && String(r[serieCamp.camp] ?? '—') === groupName,
        );
        return match ? toNumber(match[yCamp.camp]) : null;
      }),
    }));
  } else {
    series = yCamps.map((yCamp) => ({
      name: yCamp.etiqueta,
      type: 'line',
      smooth: 0.25,
      symbolSize: 6,
      stack: apilat ? 'total' : undefined,
      areaStyle: asArea ? { opacity: 0.28 } : undefined,
      data: xValues.map((x) => {
        const match = files.find((r) => String(r[xCamp!.camp] ?? '—') === x);
        return match ? toNumber(match[yCamp.camp]) : null;
      }),
    }));
  }

  const primaryY = getPrimaryY(spec);
  const showZoom = xValues.length > 12;

  return {
    ...baseChartOption(ctx),
    legend:
      series.length > 1 ? { top: 0, textStyle: { color: ctx.palette.textSecondary } } : undefined,
    grid: {
      top: series.length > 1 ? 36 : 20,
      right: 20,
      bottom: showZoom ? 54 : 24,
      left: 20,
      containLabel: true,
    },
    tooltip: {
      ...baseTooltip(ctx),
      trigger: 'axis',
      valueFormatter: (val: unknown) => formatTooltipValue(val, primaryY),
    },
    dataZoom: showZoom
      ? [
          { type: 'inside' },
          { type: 'slider', height: 18, bottom: 8, borderColor: ctx.palette.borderSubtle },
        ]
      : [{ type: 'inside' }],
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: xValues,
      axisLine: { lineStyle: { color: ctx.palette.borderSubtle } },
      axisLabel: { color: ctx.palette.textSecondary },
    },
    yAxis: {
      type: 'value',
      scale: !asArea,
      splitLine: { lineStyle: { color: ctx.palette.borderGrid } },
      axisLabel: { color: ctx.palette.textSecondary, formatter: axisLabelNumeric(primaryY) },
    },
    series,
  };
}

export const buildLinia: ChartBuilder = (spec, ctx) => buildTemporalSeriesOption(spec, ctx, false);
