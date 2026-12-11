import {
  axisLabelNumeric,
  baseChartOption,
  baseTooltip,
  type ChartBuilder,
  extractTemporalSeries,
  formatTooltipValue,
} from './shared';

const SYMBOL_SETTLE_MS = 200;

interface LineSeriesTiming {
  lineDuration: number;
  stepDelay: number;
}

/**
 * Coordina el traç continu d'esquerra a dreta per a 1 o més sèries garantint
 * que el recorregut complet (inclòs l'assentament dels símbols) quedi dins [500 ms, 1500 ms].
 */
function computeLineTiming(seriesCount: number): LineSeriesTiming {
  if (seriesCount <= 1) {
    return { lineDuration: 950, stepDelay: 0 };
  }

  const targetTotal = Math.min(1440, Math.max(1150, 1080 + seriesCount * 90));
  const sweepBudget = targetTotal - SYMBOL_SETTLE_MS;
  const lineDuration = Math.round(Math.min(820, Math.max(620, sweepBudget * 0.64)));
  const staggerSpan = Math.max(120, sweepBudget - lineDuration);
  const stepDelay = staggerSpan / (seriesCount - 1);

  return { lineDuration, stepDelay };
}

export const buildLinia: ChartBuilder = (spec, ctx) => {
  const { xValues, seriesData, primaryY } = extractTemporalSeries(spec);
  const apilat = Boolean(spec.opcions?.apilat);
  const showZoom = xValues.length > 12;
  const { lineDuration, stepDelay } = computeLineTiming(seriesData.length);

  // animationDelay escalar + easing 'linear' sincronitzen el clipPath d'esquerra a dreta amb cada símbol.
  const series = seriesData.map((entry, seriesIdx) => ({
    name: entry.name,
    type: 'line' as const,
    smooth: 0.25,
    symbolSize: 6,
    showSymbol: true,
    stack: apilat ? 'total' : undefined,
    data: entry.data,
    animation: true,
    animationDuration: lineDuration,
    animationDelay: Math.round(seriesIdx * stepDelay),
    animationEasing: 'linear',
    animationDurationUpdate: 300,
    animationEasingUpdate: 'cubicOut',
  }));

  return {
    ...baseChartOption(ctx),
    animation: true,
    legend:
      series.length > 1
        ? { top: 0, type: 'scroll', textStyle: { color: ctx.palette.textSecondary } }
        : undefined,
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
      scale: true,
      splitLine: { lineStyle: { color: ctx.palette.borderGrid } },
      axisLabel: { color: ctx.palette.textSecondary, formatter: axisLabelNumeric(primaryY) },
    },
    series,
  };
};
