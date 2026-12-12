import type { Camp, ChartSpec } from '@/api/types';
import { formatPercentatge } from '@/theme/format';
import { TEXTOS_COMU } from '@/theme/textos/comu';

import {
  axisLabelNumeric,
  baseChartOption,
  baseTooltip,
  type ChartBuilder,
  type ChartFactoryContext,
  colorWithAlpha,
  computeNiceAxisMax,
  dashedSplitLine,
  type EChartsOption,
  escapeHtml,
  extractTemporalSeries,
  formatTooltipValue,
  makeLinearGradient,
} from './shared';

const AREA_SMOOTH = 0.25;
const RAF_ALLOWANCE_PER_SERIES_MS = 32;

export interface AreaAnimationStep {
  lineOption: EChartsOption;
  areaStartOption: EChartsOption;
  areaDropOption: EChartsOption;
  lineDurationMs: number;
  areaDurationMs: number;
}

export interface AreaAnimationPlan {
  initialOption: EChartsOption;
  steps: AreaAnimationStep[];
  finalLockInOption: EChartsOption;
  interactiveResumeOption: EChartsOption;
  totalDurationMs: number;
}

interface AreaSequenceTiming {
  lineDurationMs: number;
  areaDurationMs: number;
  totalDurationMs: number;
}

interface PreparedAreaSeries {
  name: string;
  camp?: Camp;
  color: string;
  rawData: number[];
  baseData: number[];
  topData: number[];
}

/**
 * Reparteix el pressupost d'animació entre totes les sèries (traç línia → caiguda d'àrea)
 * garantint que el flux complet duri sempre dins [500 ms, 1500 ms].
 */
function computeAreaSequenceTiming(seriesCount: number): AreaSequenceTiming {
  if (seriesCount <= 0) {
    return { lineDurationMs: 0, areaDurationMs: 0, totalDurationMs: 0 };
  }

  const targetTotal =
    seriesCount === 1 ? 880 : seriesCount === 2 ? 1120 : seriesCount === 3 ? 1280 : 1360;
  const rafAllowance = Math.min(RAF_ALLOWANCE_PER_SERIES_MS * seriesCount, 192);
  const usableBudget = Math.max(520, targetTotal - rafAllowance);
  const slotMs = Math.floor(usableBudget / seriesCount);
  const lineDurationMs = Math.max(60, Math.round(slotMs * 0.56));
  const areaDurationMs = Math.max(50, slotMs - lineDurationMs);

  return {
    lineDurationMs,
    areaDurationMs,
    totalDurationMs: (lineDurationMs + areaDurationMs + RAF_ALLOWANCE_PER_SERIES_MS) * seriesCount,
  };
}

function makeAreaGradient(color: string, isDark: boolean, emphasized = false) {
  const topAlpha = emphasized ? (isDark ? 0.56 : 0.52) : isDark ? 0.44 : 0.4;
  const bottomAlpha = emphasized ? 0.14 : 0.08;
  return makeLinearGradient(
    'down',
    colorWithAlpha(color, topAlpha),
    colorWithAlpha(color, bottomAlpha),
  );
}

function prepareAreaModel(spec: ChartSpec, ctx: ChartFactoryContext) {
  const { xValues, seriesData, primaryY } = extractTemporalSeries(spec);
  const apilat = spec.opcions?.apilat !== false;
  const showZoom = xValues.length > 12;
  const showRegularSymbols = xValues.length <= 24;
  const { palette, fontScale } = ctx;
  const yCamps = spec.codificacio.y ?? [];

  const prepared: PreparedAreaSeries[] = [];
  let runningTotal = xValues.map(() => 0);

  for (let i = 0; i < seriesData.length; i += 1) {
    const entry = seriesData[i]!;
    const camp = spec.codificacio.serie ? primaryY : (yCamps[i] ?? primaryY);
    const color = palette.series[i % palette.series.length] ?? '#5ac496';
    const rawData = entry.data.map((v) => v ?? 0);
    const baseData = apilat ? [...runningTotal] : xValues.map(() => 0);
    const topData = rawData.map((val, idx) => (baseData[idx] ?? 0) + val);

    if (apilat) {
      runningTotal = topData;
    }

    prepared.push({ name: entry.name, camp, color, rawData, baseData, topData });
  }

  let rawMin = 0;
  let rawMax = 0;
  for (const s of prepared) {
    for (const v of s.baseData) {
      if (v < rawMin) rawMin = v;
      if (v > rawMax) rawMax = v;
    }
    for (const v of s.topData) {
      if (v < rawMin) rawMin = v;
      if (v > rawMax) rawMax = v;
    }
  }

  const yMin = rawMin < 0 ? -computeNiceAxisMax(Math.abs(rawMin)) : 0;
  const yMax = computeNiceAxisMax(rawMax);
  const multiSeries = prepared.length > 1;
  const sameUnit =
    Boolean(spec.codificacio.serie) ||
    prepared.every(
      (s) =>
        s.camp?.tipus === prepared[0]?.camp?.tipus && s.camp?.unitat === prepared[0]?.camp?.unitat,
    );

  const xLabelPrefix = spec.codificacio.x?.tipus === 'any' ? `${spec.codificacio.x.etiqueta} ` : '';
  const accentColor = palette.series[0] ?? '#5ac496';

  const sharedScaffold: EChartsOption = {
    ...baseChartOption(ctx),
    legend: multiSeries
      ? {
          top: 0,
          left: 0,
          type: 'scroll',
          icon: 'circle',
          itemWidth: 8,
          itemHeight: 8,
          itemGap: 14,
          data: prepared.map((s) => ({
            name: s.name,
            itemStyle: { color: s.color, borderWidth: 0 },
          })),
          textStyle: { color: palette.textSecondary, fontSize: Math.round(12 * fontScale) },
        }
      : undefined,
    grid: {
      top: multiSeries ? 38 : 20,
      right: 20,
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
        const valuesAtX = prepared.map((s) => s.rawData[xIdx] ?? 0);
        const allNonNegative = valuesAtX.every((v) => v >= 0);
        const total = valuesAtX.reduce((acc, v) => acc + v, 0);
        const showTotal = apilat && multiSeries && sameUnit && allNonNegative && total > 0;

        // Ordre visual de dalt a baix (coincidint amb les franges apilades).
        const orderedIndices = prepared.map((_, idx) => idx).reverse();
        const rowsHtml = orderedIndices
          .map((sIdx) => {
            const s = prepared[sIdx]!;
            const val = s.rawData[xIdx] ?? 0;
            const pctHtml =
              showTotal && primaryY?.tipus !== 'percentatge'
                ? `<span style="color:${escapeHtml(palette.textSecondary)};font-size:0.88em;min-width:34px;text-align:right">${escapeHtml(formatPercentatge((val / total) * 100))}</span>`
                : '';

            return [
              `<div style="display:flex;align-items:center;gap:6px;margin-top:4px">`,
              `<span style="width:8px;height:8px;border-radius:999px;background:${escapeHtml(s.color)};display:inline-block;flex-shrink:0"></span>`,
              `<span style="color:${escapeHtml(palette.textSecondary)}">${escapeHtml(s.name)}</span>`,
              `<strong style="margin-left:auto;font-variant-numeric:tabular-nums;color:${escapeHtml(palette.textPrimary)}">${escapeHtml(formatTooltipValue(val, s.camp ?? primaryY))}</strong>`,
              pctHtml,
              `</div>`,
            ].join('');
          })
          .join('');

        return [
          `<div style="min-width:176px">`,
          `<div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding-bottom:4px;margin-bottom:2px;border-bottom:1px solid ${escapeHtml(palette.borderSubtle)}">`,
          `<strong style="color:${escapeHtml(palette.textPrimary)}">${escapeHtml(header)}</strong>`,
          showTotal
            ? `<span style="font-size:0.9em;color:${escapeHtml(palette.textSecondary)};font-variant-numeric:tabular-nums">${escapeHtml(TEXTOS_COMU.grafic.total)} ${escapeHtml(formatTooltipValue(total, primaryY))}</span>`
            : '',
          `</div>`,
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
            fillerColor: colorWithAlpha(accentColor, 0.16),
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
      min: yMin,
      max: yMax,
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: dashedSplitLine(palette),
      axisLabel: { color: palette.textSecondary, formatter: axisLabelNumeric(primaryY) },
    },
  };

  const finalSeries = prepared.map((s, idx) => ({
    id: `area_final_${idx}`,
    name: s.name,
    type: 'line' as const,
    smooth: AREA_SMOOTH,
    symbol: 'circle',
    symbolSize: 5.5,
    showSymbol: showRegularSymbols,
    stack: apilat ? 'total' : undefined,
    stackStrategy: apilat ? ('all' as const) : undefined,
    itemStyle: {
      color: palette.surface,
      borderColor: s.color,
      borderWidth: 1.8,
    },
    lineStyle: {
      color: s.color,
      width: 2.4,
      cap: 'round' as const,
      join: 'round' as const,
    },
    areaStyle: {
      color: makeAreaGradient(s.color, palette.isDark, false),
      opacity: 1,
    },
    emphasis: {
      focus: multiSeries ? ('series' as const) : ('none' as const),
      scale: 1.3,
      lineStyle: {
        width: 3,
        shadowBlur: 8,
        shadowColor: colorWithAlpha(s.color, palette.isDark ? 0.42 : 0.25),
      },
      areaStyle: {
        color: makeAreaGradient(s.color, palette.isDark, true),
        opacity: 1,
      },
    },
    blur: multiSeries
      ? {
          lineStyle: { opacity: 0.22 },
          itemStyle: { opacity: 0.2 },
          areaStyle: { opacity: 0.16 },
        }
      : undefined,
    data: s.rawData,
  }));

  return {
    xValues,
    prepared,
    sharedScaffold,
    finalSeries,
    showRegularSymbols,
    palette,
  };
}

function makePlaceholderSeries(s: PreparedAreaSeries, idx: number): Record<string, unknown> {
  return {
    id: `area_ph_${idx}`,
    name: s.name,
    type: 'line',
    data: [],
    silent: true,
    showSymbol: false,
    animation: false,
    itemStyle: { color: s.color },
    lineStyle: { color: s.color, opacity: 0 },
  };
}

function makeAnimLineSeries(
  s: PreparedAreaSeries,
  idx: number,
  entering: boolean,
  lineDurationMs: number,
  showRegularSymbols: boolean,
  surfaceColor: string,
): Record<string, unknown> {
  return {
    id: `area_line_${idx}`,
    name: s.name,
    type: 'line',
    smooth: AREA_SMOOTH,
    symbol: 'circle',
    symbolSize: 5.5,
    showSymbol: showRegularSymbols,
    z: 3,
    itemStyle: {
      color: surfaceColor,
      borderColor: s.color,
      borderWidth: 1.8,
    },
    lineStyle: {
      color: s.color,
      width: 2.4,
      cap: 'round',
      join: 'round',
    },
    data: s.topData,
    animation: entering,
    animationDuration: entering ? lineDurationMs : 0,
    animationDelay: 0,
    animationEasing: 'linear',
    animationDurationUpdate: 0,
  };
}

function makeAnimBaseSeries(idx: number, data: number[]): Record<string, unknown> {
  return {
    id: `area_base_${idx}`,
    type: 'line',
    stack: `area_anim_${idx}`,
    stackStrategy: 'all',
    smooth: AREA_SMOOTH,
    showSymbol: false,
    silent: true,
    z: 1,
    lineStyle: { opacity: 0, width: 0 },
    data,
    animation: false,
  };
}

function makeAnimFillSeries(
  s: PreparedAreaSeries,
  idx: number,
  data: number[],
  dropping: boolean,
  areaDurationMs: number,
  isDark: boolean,
): Record<string, unknown> {
  return {
    id: `area_fill_${idx}`,
    type: 'line',
    stack: `area_anim_${idx}`,
    stackStrategy: 'all',
    smooth: AREA_SMOOTH,
    showSymbol: false,
    silent: true,
    z: 2,
    lineStyle: { opacity: 0, width: 0 },
    itemStyle: { color: s.color },
    areaStyle: {
      color: makeAreaGradient(s.color, isDark, false),
      opacity: 1,
    },
    data,
    animation: dropping,
    animationDuration: 0,
    animationDurationUpdate: dropping ? areaDurationMs : 0,
    animationEasingUpdate: 'cubicOut',
  };
}

/**
 * Construeix el pla pur de seqüenciació per a `area`:
 * per a cada sèrie i = 0..N-1: traç de la línia d'esquerra a dreta → caiguda de l'àrea cap avall.
 * Al final fixa l'estat interactiu natiu sense salts d'escala vertical.
 */
export function buildAreaAnimationPlan(
  spec: ChartSpec,
  ctx: ChartFactoryContext,
): AreaAnimationPlan {
  const { xValues, prepared, sharedScaffold, finalSeries, showRegularSymbols, palette } =
    prepareAreaModel(spec, ctx);
  const timing = computeAreaSequenceTiming(prepared.length);
  const zeros = xValues.map(() => 0);

  const finalLockInOption: EChartsOption = {
    ...sharedScaffold,
    animation: false,
    series: finalSeries,
  };

  const interactiveResumeOption: EChartsOption = {
    animation: true,
    animationDurationUpdate: 300,
    animationEasingUpdate: 'cubicOut',
  };

  if (prepared.length === 0) {
    return {
      initialOption: finalLockInOption,
      steps: [],
      finalLockInOption,
      interactiveResumeOption,
      totalDurationMs: 0,
    };
  }

  const buildCompletedUpTo = (exclusiveEnd: number): Array<Record<string, unknown>> => {
    const completed: Array<Record<string, unknown>> = [];
    for (let k = 0; k < exclusiveEnd; k += 1) {
      const s = prepared[k]!;
      completed.push(
        makeAnimBaseSeries(k, s.baseData),
        makeAnimFillSeries(s, k, s.rawData, false, timing.areaDurationMs, palette.isDark),
        makeAnimLineSeries(s, k, false, timing.lineDurationMs, showRegularSymbols, palette.surface),
      );
    }
    return completed;
  };

  const buildPlaceholdersFrom = (startIdx: number): Array<Record<string, unknown>> => {
    const placeholders: Array<Record<string, unknown>> = [];
    for (let k = startIdx; k < prepared.length; k += 1) {
      placeholders.push(makePlaceholderSeries(prepared[k]!, k));
    }
    return placeholders;
  };

  const steps: AreaAnimationStep[] = prepared.map((s, idx) => {
    const completed = buildCompletedUpTo(idx);
    const placeholders = buildPlaceholdersFrom(idx + 1);

    const lineSeries = [
      ...completed,
      makeAnimLineSeries(s, idx, true, timing.lineDurationMs, showRegularSymbols, palette.surface),
      ...placeholders,
    ];

    // Frame B0: crea el polígon col·lapsat (gruix 0) enganxat a la corba superior topData.
    const areaStartSeries = [
      ...completed,
      makeAnimBaseSeries(idx, s.topData),
      makeAnimFillSeries(s, idx, zeros, false, timing.areaDurationMs, palette.isDark),
      makeAnimLineSeries(s, idx, false, timing.lineDurationMs, showRegularSymbols, palette.surface),
      ...placeholders,
    ];

    // Frame B1: la base baixa de topData cap a baseData mentre el sostre es manté a topData.
    const areaDropSeries = [
      ...completed,
      makeAnimBaseSeries(idx, s.baseData),
      makeAnimFillSeries(s, idx, s.rawData, true, timing.areaDurationMs, palette.isDark),
      makeAnimLineSeries(s, idx, false, timing.lineDurationMs, showRegularSymbols, palette.surface),
      ...placeholders,
    ];

    return {
      lineOption: { series: lineSeries },
      areaStartOption: { series: areaStartSeries },
      areaDropOption: { series: areaDropSeries },
      lineDurationMs: timing.lineDurationMs,
      areaDurationMs: timing.areaDurationMs,
    };
  });

  const initialOption: EChartsOption = {
    ...sharedScaffold,
    animation: true,
    series: steps[0]!.lineOption.series,
  };

  return {
    initialOption,
    steps,
    finalLockInOption,
    interactiveResumeOption,
    totalDurationMs: timing.totalDurationMs,
  };
}

export const buildArea: ChartBuilder = (spec, ctx) => {
  const { sharedScaffold, finalSeries } = prepareAreaModel(spec, ctx);
  return {
    ...sharedScaffold,
    animation: true,
    animationDurationUpdate: 300,
    animationEasingUpdate: 'cubicOut',
    series: finalSeries,
  };
};
