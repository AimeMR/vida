import type { Camp } from '@/api/types';
import { formatCompacte, formatDecimal } from '@/theme/format';

import {
  axisLabelNumeric,
  baseChartOption,
  baseTooltip,
  type ChartBuilder,
  colorWithAlpha,
  dashedSplitLine,
  escapeHtml,
  extractTemporalSeries,
  formatTooltipValue,
} from './shared';

const SYMBOL_SETTLE_MS = 200;
const MAX_END_NAME_LEN = 15;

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

function truncateLabel(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1).trimEnd()}…`;
}

function formatEndValue(val: number, camp?: Camp): string {
  if (camp?.tipus === 'percentatge') return `${formatCompacte(val)} %`;
  return formatCompacte(val);
}

function formatStepDelta(
  val: number,
  prev: number,
  camp?: Camp,
): { text: string; positive: boolean } | null {
  if (camp?.tipus === 'percentatge') {
    const diffPts = val - prev;
    if (Math.abs(diffPts) < 0.005) return null;
    const sign = diffPts > 0 ? '+' : '';
    return { text: `${sign}${formatDecimal(diffPts)} pts`, positive: diffPts > 0 };
  }
  if (prev === 0) return null;
  const pct = ((val - prev) / Math.abs(prev)) * 100;
  if (!Number.isFinite(pct) || Math.abs(pct) < 0.05) return null;
  const sign = pct > 0 ? '+' : '';
  return { text: `${sign}${formatDecimal(pct)} %`, positive: pct > 0 };
}

export const buildLinia: ChartBuilder = (spec, ctx) => {
  const { xValues, seriesData, primaryY } = extractTemporalSeries(spec);
  const apilat = Boolean(spec.opcions?.apilat);
  const showZoom = xValues.length > 12;
  const multiSeries = seriesData.length > 1;
  const showRegularSymbols = xValues.length <= 24;
  const { lineDuration, stepDelay } = computeLineTiming(seriesData.length);
  const { palette, fontScale } = ctx;

  // Camp corresponent a cada sèrie per formatar unitats al tooltip i a les etiquetes finals.
  const yCamps = spec.codificacio.y ?? [];
  const campForSeries = (seriesIdx: number): Camp | undefined =>
    spec.codificacio.serie ? primaryY : (yCamps[seriesIdx] ?? primaryY);

  // Calcula l'amplada dreta necessària per a les etiquetes finals directes sense talls.
  let maxEndLabelChars = 0;
  const endLabels = seriesData.map((entry, seriesIdx) => {
    let lastValidIdx = -1;
    for (let i = entry.data.length - 1; i >= 0; i -= 1) {
      if (entry.data[i] !== null && entry.data[i] !== undefined) {
        lastValidIdx = i;
        break;
      }
    }
    if (lastValidIdx < 0) return { lastValidIdx: -1, text: '' };
    const lastVal = entry.data[lastValidIdx]!;
    const valStr = formatEndValue(lastVal, campForSeries(seriesIdx));
    const text = multiSeries
      ? `${truncateLabel(entry.name, MAX_END_NAME_LEN)} · ${valStr}`
      : valStr;
    if (text.length > maxEndLabelChars) maxEndLabelChars = text.length;
    return { lastValidIdx, text };
  });

  // Només mostrem llegenda superior si hi ha zoom (on el final pot quedar fora de pantalla) o apilat.
  const showTopLegend = multiSeries && (showZoom || apilat || seriesData.length > 6);
  const showDirectEndLabels = !apilat && maxEndLabelChars > 0;
  const computedRightPad = showDirectEndLabels
    ? Math.min(185, Math.max(66, Math.round(maxEndLabelChars * 6.8 * fontScale + 20)))
    : 22;

  const endLabelFontSize = Math.round(12 * fontScale);
  const positiveColor = palette.series[0] ?? '#5ac496';
  const negativeColor = palette.isDark ? '#ec6b60' : palette.errorSoft;

  // animationDelay escalar + easing 'linear' sincronitzen el clipPath d'esquerra a dreta amb cada símbol.
  const series = seriesData.map((entry, seriesIdx) => {
    const color = palette.series[seriesIdx % palette.series.length] ?? '#5ac496';
    const endInfo = endLabels[seriesIdx]!;

    const styledData = entry.data.map((val, ptIdx) => {
      if (val === null) return null;
      const isEndPoint = showDirectEndLabels && ptIdx === endInfo.lastValidIdx;
      if (!isEndPoint) return val;

      return {
        value: val,
        symbol: 'circle',
        symbolSize: 8.5,
        itemStyle: {
          opacity: 1,
          color,
          borderColor: palette.surface,
          borderWidth: 2,
          shadowBlur: 9,
          shadowColor: colorWithAlpha(color, palette.isDark ? 0.55 : 0.35),
        },
        label: {
          show: true,
          position: 'right' as const,
          distance: 9,
          formatter: () => endInfo.text,
          color: multiSeries ? color : palette.textPrimary,
          fontWeight: 700,
          fontSize: endLabelFontSize,
          backgroundColor: colorWithAlpha(palette.surface, 0.82),
          padding: [1, 3],
          borderRadius: 4,
        },
      };
    });

    return {
      name: entry.name,
      type: 'line' as const,
      smooth: 0.25,
      symbol: 'circle',
      symbolSize: 6,
      showSymbol: true,
      showAllSymbol: showDirectEndLabels ? true : 'auto',
      stack: apilat ? 'total' : undefined,
      lineStyle: {
        color,
        width: 2.6,
        cap: 'round' as const,
        join: 'round' as const,
      },
      itemStyle: {
        opacity: showRegularSymbols ? 1 : 0,
        color: palette.surface,
        borderColor: color,
        borderWidth: 2,
      },
      emphasis: {
        focus: multiSeries ? ('series' as const) : ('none' as const),
        scale: 1.35,
        itemStyle: {
          opacity: 1,
        },
        lineStyle: {
          width: 3.2,
          shadowBlur: 8,
          shadowColor: colorWithAlpha(color, palette.isDark ? 0.45 : 0.25),
        },
      },
      blur: multiSeries
        ? {
            lineStyle: { opacity: 0.22 },
            itemStyle: { opacity: 0.22 },
            label: { opacity: 0.25 },
          }
        : undefined,
      labelLayout: showDirectEndLabels ? { moveOverlap: 'shiftY' as const } : undefined,
      data: styledData,
      animation: true,
      animationDuration: lineDuration,
      animationDelay: Math.round(seriesIdx * stepDelay),
      animationEasing: 'linear',
      animationDurationUpdate: 300,
      animationEasingUpdate: 'cubicOut',
    };
  });

  const xLabelPrefix = spec.codificacio.x?.tipus === 'any' ? `${spec.codificacio.x.etiqueta} ` : '';

  return {
    ...baseChartOption(ctx),
    animation: true,
    legend: showTopLegend
      ? {
          top: 0,
          left: 0,
          type: 'scroll',
          icon: 'circle',
          itemWidth: 8,
          itemHeight: 8,
          itemGap: 14,
          data: seriesData.map((entry, seriesIdx) => ({
            name: entry.name,
            itemStyle: {
              color: palette.series[seriesIdx % palette.series.length] ?? '#5ac496',
              borderWidth: 0,
            },
          })),
          textStyle: { color: palette.textSecondary, fontSize: Math.round(12 * fontScale) },
        }
      : undefined,
    grid: {
      top: showTopLegend ? 38 : 20,
      right: computedRightPad,
      bottom: showZoom ? 54 : 26,
      left: 16,
      containLabel: true,
    },
    tooltip: {
      ...baseTooltip(ctx),
      trigger: 'axis',
      axisPointer: {
        type: 'line',
        lineStyle: {
          color: palette.textSecondary,
          type: 'dashed',
          width: 1.2,
          opacity: 0.65,
        },
      },
      formatter: (params: unknown) => {
        const list = Array.isArray(params) ? params : [params];
        const first = list[0] as { dataIndex?: number } | undefined;
        const xIdx = first?.dataIndex ?? -1;
        if (xIdx < 0 || xIdx >= xValues.length) return '';

        const header = `${xLabelPrefix}${xValues[xIdx] ?? '—'}`;
        const rowsHtml = seriesData
          .map((entry, sIdx) => {
            const val = entry.data[xIdx];
            if (val === null || val === undefined) return '';
            const camp = campForSeries(sIdx);
            const col = palette.series[sIdx % palette.series.length] ?? '#5ac496';

            // Busca el valor anterior no nul per calcular la variació respecte al punt previ.
            let prev: number | null = null;
            for (let j = xIdx - 1; j >= 0; j -= 1) {
              const candidate = entry.data[j];
              if (candidate !== null && candidate !== undefined) {
                prev = candidate;
                break;
              }
            }
            const delta = prev !== null ? formatStepDelta(val, prev, camp) : null;
            const deltaHtml = delta
              ? `<span style="font-size:0.86em;font-weight:600;color:${escapeHtml(delta.positive ? positiveColor : negativeColor)}">${escapeHtml(delta.text)}</span>`
              : '';

            return [
              `<div style="display:flex;align-items:center;gap:6px;margin-top:4px">`,
              `<span style="width:8px;height:8px;border-radius:999px;background:${escapeHtml(col)};display:inline-block;flex-shrink:0"></span>`,
              `<span style="color:${escapeHtml(palette.textSecondary)}">${escapeHtml(entry.name)}</span>`,
              `<strong style="margin-left:auto;font-variant-numeric:tabular-nums;color:${escapeHtml(palette.textPrimary)}">${escapeHtml(formatTooltipValue(val, camp))}</strong>`,
              deltaHtml,
              `</div>`,
            ].join('');
          })
          .filter(Boolean)
          .join('');

        if (!rowsHtml) return '';

        return [
          `<div style="min-width:170px">`,
          `<div style="font-weight:700;color:${escapeHtml(palette.textPrimary)};padding-bottom:4px;margin-bottom:2px;border-bottom:1px solid ${escapeHtml(palette.borderSubtle)}">${escapeHtml(header)}</div>`,
          rowsHtml,
          `</div>`,
        ].join('');
      },
    },
    dataZoom: showZoom
      ? [
          { type: 'inside' },
          {
            type: 'slider',
            height: 18,
            bottom: 8,
            borderColor: palette.borderSubtle,
            fillerColor: colorWithAlpha(positiveColor, 0.16),
          },
        ]
      : [{ type: 'inside' }],
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: xValues,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: palette.borderSubtle } },
      axisLabel: { color: palette.textSecondary, margin: 10 },
    },
    yAxis: {
      type: 'value',
      scale: true,
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: dashedSplitLine(palette),
      axisLabel: { color: palette.textSecondary, formatter: axisLabelNumeric(primaryY) },
    },
    series,
  };
};
