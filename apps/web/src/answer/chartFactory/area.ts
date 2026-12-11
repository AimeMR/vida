import type { ChartSpec } from '@/api/types';

import {
  axisLabelNumeric,
  baseChartOption,
  baseTooltip,
  type ChartBuilder,
  type ChartFactoryContext,
  computeNiceAxisMax,
  type EChartsOption,
  extractTemporalSeries,
  formatTooltipValue,
} from './shared';

const AREA_OPACITY = 0.28;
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

function prepareAreaModel(spec: ChartSpec, ctx: ChartFactoryContext) {
  const { xValues, seriesData, primaryY } = extractTemporalSeries(spec);
  const apilat = spec.opcions?.apilat !== false;
  const showZoom = xValues.length > 12;

  const prepared: PreparedAreaSeries[] = [];
  let runningTotal = xValues.map(() => 0);

  for (let i = 0; i < seriesData.length; i += 1) {
    const entry = seriesData[i]!;
    const color = ctx.palette.series[i % ctx.palette.series.length] ?? '#5ac496';
    const rawData = entry.data.map((v) => v ?? 0);
    const baseData = apilat ? [...runningTotal] : xValues.map(() => 0);
    const topData = rawData.map((val, idx) => (baseData[idx] ?? 0) + val);

    if (apilat) {
      runningTotal = topData;
    }

    prepared.push({ name: entry.name, color, rawData, baseData, topData });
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

  const sharedScaffold: EChartsOption = {
    ...baseChartOption(ctx),
    legend:
      prepared.length > 1
        ? {
            top: 0,
            type: 'scroll',
            data: prepared.map((s) => s.name),
            textStyle: { color: ctx.palette.textSecondary },
          }
        : undefined,
    grid: {
      top: prepared.length > 1 ? 36 : 20,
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
      min: yMin,
      max: yMax,
      splitLine: { lineStyle: { color: ctx.palette.borderGrid } },
      axisLabel: { color: ctx.palette.textSecondary, formatter: axisLabelNumeric(primaryY) },
    },
  };

  const finalSeries = prepared.map((s, idx) => ({
    id: `area_final_${idx}`,
    name: s.name,
    type: 'line' as const,
    smooth: AREA_SMOOTH,
    symbolSize: 6,
    showSymbol: true,
    stack: apilat ? 'total' : undefined,
    stackStrategy: apilat ? ('all' as const) : undefined,
    itemStyle: { color: s.color },
    lineStyle: { color: s.color, width: 2 },
    areaStyle: { color: s.color, opacity: AREA_OPACITY },
    data: s.rawData,
  }));

  return {
    xValues,
    prepared,
    sharedScaffold,
    finalSeries,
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
): Record<string, unknown> {
  return {
    id: `area_line_${idx}`,
    name: s.name,
    type: 'line',
    smooth: AREA_SMOOTH,
    symbolSize: 6,
    showSymbol: true,
    z: 3,
    itemStyle: { color: s.color },
    lineStyle: { color: s.color, width: 2 },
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
    areaStyle: { color: s.color, opacity: AREA_OPACITY },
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
  const { xValues, prepared, sharedScaffold, finalSeries } = prepareAreaModel(spec, ctx);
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
        makeAnimFillSeries(s, k, s.rawData, false, timing.areaDurationMs),
        makeAnimLineSeries(s, k, false, timing.lineDurationMs),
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
      makeAnimLineSeries(s, idx, true, timing.lineDurationMs),
      ...placeholders,
    ];

    // Frame B0: crea el polígon col·lapsat (gruix 0) enganxat a la corba superior topData.
    const areaStartSeries = [
      ...completed,
      makeAnimBaseSeries(idx, s.topData),
      makeAnimFillSeries(s, idx, zeros, false, timing.areaDurationMs),
      makeAnimLineSeries(s, idx, false, timing.lineDurationMs),
      ...placeholders,
    ];

    // Frame B1: la base baixa de topData cap a baseData mentre el sostre es manté a topData.
    const areaDropSeries = [
      ...completed,
      makeAnimBaseSeries(idx, s.baseData),
      makeAnimFillSeries(s, idx, s.rawData, true, timing.areaDurationMs),
      makeAnimLineSeries(s, idx, false, timing.lineDurationMs),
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
