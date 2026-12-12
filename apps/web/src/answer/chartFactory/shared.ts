import {
  BarChart,
  BoxplotChart,
  CustomChart,
  LineChart,
  PieChart,
  ScatterChart,
  TreeChart,
  TreemapChart,
} from 'echarts/charts';
import {
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TitleComponent,
  TooltipComponent,
  VisualMapComponent,
} from 'echarts/components';
import * as echarts from 'echarts/core';
import { CanvasRenderer, SVGRenderer } from 'echarts/renderers';

import type { Camp, ChartSpec, Fila } from '@/api/types';
import { formatCompacte, formatValor, type PaletteTokens } from '@/theme/format';

echarts.use([
  BarChart,
  LineChart,
  PieChart,
  ScatterChart,
  BoxplotChart,
  TreemapChart,
  TreeChart,
  CustomChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  MarkLineComponent,
  TitleComponent,
  DataZoomComponent,
  VisualMapComponent,
  CanvasRenderer,
  SVGRenderer,
]);

export { echarts };
export type EChartsOption = echarts.EChartsCoreOption;

export interface ChartFactoryContext {
  palette: PaletteTokens;
  fontScale: number;
}

/** Línea de referencia del modo comprobador (A30): el valor que afirma el usuario. */
export interface ReferenciaGrafic {
  valor: number;
  etiqueta: string;
}

export type ChartBuilder = (spec: ChartSpec, ctx: ChartFactoryContext) => EChartsOption;

export const ANIMATION_MIN_TOTAL_MS = 500;
export const ANIMATION_MAX_TOTAL_MS = 1500;

export interface StaggerAnimationTiming {
  duration: number;
  stepDelay: number;
  totalDuration: number;
  delayFor: (visualIdx: number) => number;
}

/**
 * Calcula durada i retard escalonat per a N elements visuals garantint
 * que la durada total percebuda quedi sempre dins [500 ms, 1500 ms].
 */
export function computeStaggerTiming(count: number): StaggerAnimationTiming {
  if (count <= 1) {
    return {
      duration: 750,
      stepDelay: 0,
      totalDuration: 750,
      delayFor: () => 0,
    };
  }

  const targetTotal = Math.min(1450, Math.max(700, 620 + count * 65));
  const duration = Math.round(Math.min(480, Math.max(280, targetTotal * 0.42)));
  const staggerSpan = Math.max(120, targetTotal - duration);
  const stepDelay = staggerSpan / (count - 1);

  return {
    duration,
    stepDelay,
    totalDuration: Math.round(staggerSpan + duration),
    delayFor: (visualIdx: number) => {
      const clamped = Math.max(0, Math.min(count - 1, visualIdx));
      return Math.round(clamped * stepDelay);
    },
  };
}

/**
 * Calcula una cota superior neta per a l'eix Y perquè l'escala quedi fixada
 * des del primer frame sense salts verticals.
 */
export function computeNiceAxisMax(rawMax: number): number {
  if (!Number.isFinite(rawMax) || rawMax <= 0) return 1;
  const padded = rawMax * 1.06;
  const exponent = Math.floor(Math.log10(padded));
  const magnitude = 10 ** exponent;
  const normalized = padded / magnitude;
  const niceSteps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const nice = niceSteps.find((step) => step >= normalized) ?? 10;
  return Number((nice * magnitude).toPrecision(12));
}

export interface ExtractedTemporalSeries {
  xValues: string[];
  seriesData: Array<{ name: string; data: Array<number | null> }>;
  primaryY?: Camp;
}

/**
 * Extreu l'eix X ordenat i les sèries numèriques d'un ChartSpec temporal.
 * Helper compartit entre `linia.ts` i `area.ts`.
 */
export function extractTemporalSeries(spec: ChartSpec): ExtractedTemporalSeries {
  const xCamp = getPrimaryX(spec);
  const yCamps = spec.codificacio.y ?? [];
  const serieCamp = spec.codificacio.serie;
  const files = spec.dades.files;

  const xValues = Array.from(
    new Set(files.map((r) => String(xCamp ? (r[xCamp.camp] ?? '—') : '—'))),
  );

  const seriesData: Array<{ name: string; data: Array<number | null> }> = [];

  if (serieCamp && yCamps[0]) {
    const yCamp = yCamps[0];
    const groups = Array.from(new Set(files.map((r) => String(r[serieCamp.camp] ?? '—'))));
    for (const groupName of groups) {
      seriesData.push({
        name: groupName,
        data: xValues.map((x) => {
          const match = files.find(
            (r) =>
              String(r[xCamp!.camp] ?? '—') === x && String(r[serieCamp.camp] ?? '—') === groupName,
          );
          return match ? toNumber(match[yCamp.camp]) : null;
        }),
      });
    }
  } else {
    for (const yCamp of yCamps) {
      seriesData.push({
        name: yCamp.etiqueta,
        data: xValues.map((x) => {
          const match = files.find((r) => String(r[xCamp!.camp] ?? '—') === x);
          return match ? toNumber(match[yCamp.camp]) : null;
        }),
      });
    }
  }

  return {
    xValues,
    seriesData,
    primaryY: getPrimaryY(spec),
  };
}

export function toNumber(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const n = Number(val);
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

export function sortRowsByOption(
  rows: Fila[],
  camp: string | undefined,
  ordre?: 'asc' | 'desc' | null,
): Fila[] {
  if (!camp || !ordre) return rows;
  const factor = ordre === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => (toNumber(a[camp]) - toNumber(b[camp])) * factor);
}

export function getPrimaryY(spec: ChartSpec): Camp | undefined {
  return (
    spec.codificacio.y?.[0] ??
    spec.dades.columnes.find(
      (c) => c.tipus === 'enter' || c.tipus === 'decimal' || c.tipus === 'percentatge',
    )
  );
}

export function getPrimaryX(spec: ChartSpec): Camp | undefined {
  return spec.codificacio.x ?? spec.dades.columnes[0];
}

export function baseTooltip(ctx: ChartFactoryContext): Record<string, unknown> {
  const fontSize = Math.round(12 * ctx.fontScale);
  const shadow = ctx.palette.isDark
    ? '0 10px 26px rgba(0, 0, 0, 0.42)'
    : '0 8px 22px rgba(31, 29, 26, 0.10)';
  return {
    backgroundColor: ctx.palette.surface,
    borderColor: ctx.palette.borderSubtle,
    borderWidth: 1,
    padding: [10, 12],
    extraCssText: `border-radius: 12px; box-shadow: ${shadow};`,
    textStyle: {
      color: ctx.palette.textPrimary,
      fontFamily: 'Nunito, ui-sans-serif, system-ui, sans-serif',
      fontSize,
    },
  };
}

/**
 * Aplica opacitat a un color hexadecimal (`#rgb` o `#rrggbb`) retornant `rgba(...)`.
 */
export function colorWithAlpha(color: string, alpha: number): string {
  const clamped = Math.max(0, Math.min(1, alpha));
  const trimmed = color.trim();
  if (trimmed.startsWith('#')) {
    const raw = trimmed.slice(1);
    const hex =
      raw.length === 3
        ? raw
            .split('')
            .map((ch) => ch + ch)
            .join('')
        : raw;
    if (hex.length === 6) {
      const r = Number.parseInt(hex.slice(0, 2), 16);
      const g = Number.parseInt(hex.slice(2, 4), 16);
      const b = Number.parseInt(hex.slice(4, 6), 16);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        return `rgba(${r}, ${g}, ${b}, ${clamped})`;
      }
    }
  }
  return trimmed;
}

export interface LinearGradientFill {
  type: 'linear';
  x: number;
  y: number;
  x2: number;
  y2: number;
  colorStops: Array<{ offset: number; color: string }>;
}

/**
 * Crea un degradat lineal natiu d'ECharts (compatible amb Canvas i exportació SVG).
 */
export function makeLinearGradient(
  direction: 'right' | 'left' | 'up' | 'down',
  startColor: string,
  endColor: string,
): LinearGradientFill {
  const coords =
    direction === 'right'
      ? { x: 0, y: 0, x2: 1, y2: 0 }
      : direction === 'left'
        ? { x: 1, y: 0, x2: 0, y2: 0 }
        : direction === 'up'
          ? { x: 0, y: 1, x2: 0, y2: 0 }
          : { x: 0, y: 0, x2: 0, y2: 1 };

  return {
    type: 'linear',
    ...coords,
    colorStops: [
      { offset: 0, color: startColor },
      { offset: 1, color: endColor },
    ],
  };
}

export function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export interface RichTooltipCardOptions {
  color: string;
  title: string;
  valueText: string;
  subtitle?: string;
  palette: PaletteTokens;
}

/**
 * Renderitza el cos HTML d'un tooltip editorial net i consistent amb `tabular-nums`.
 */
export function renderRichTooltipCard({
  color,
  title,
  valueText,
  subtitle,
  palette,
}: RichTooltipCardOptions): string {
  const safeTitle = escapeHtml(title);
  const safeValue = escapeHtml(valueText);
  const safeSubtitle = subtitle ? escapeHtml(subtitle) : '';

  return [
    `<div style="min-width:150px">`,
    `<div style="display:flex;align-items:center;gap:6px;margin-bottom:3px">`,
    `<span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${escapeHtml(color)};flex-shrink:0"></span>`,
    `<strong style="color:${escapeHtml(palette.textPrimary)};font-weight:700">${safeTitle}</strong>`,
    `</div>`,
    `<div style="font-size:1.12em;font-weight:700;font-variant-numeric:tabular-nums;color:${escapeHtml(palette.textPrimary)}">${safeValue}</div>`,
    safeSubtitle
      ? `<div style="font-size:0.92em;color:${escapeHtml(palette.textSecondary)};margin-top:2px">${safeSubtitle}</div>`
      : '',
    `</div>`,
  ].join('');
}

export function dashedSplitLine(palette: PaletteTokens): Record<string, unknown> {
  return {
    lineStyle: {
      color: palette.borderGrid,
      type: 'dashed',
      opacity: palette.isDark ? 0.65 : 0.78,
    },
  };
}

export function baseChartOption(ctx: ChartFactoryContext): EChartsOption {
  const fontSize = Math.round(12 * ctx.fontScale);
  return {
    backgroundColor: 'transparent',
    color: [...ctx.palette.series],
    textStyle: {
      fontFamily: 'Nunito, ui-sans-serif, system-ui, sans-serif',
      color: ctx.palette.textPrimary,
      fontSize,
    },
    tooltip: baseTooltip(ctx),
  };
}

export function axisLabelNumeric(camp?: Camp) {
  return (val: number) => {
    if (camp?.tipus === 'percentatge') return `${formatCompacte(val)} %`;
    return formatCompacte(val);
  };
}

export function formatTooltipValue(val: unknown, camp?: Camp): string {
  if (typeof val === 'number') {
    return formatValor(val, camp);
  }
  return String(val ?? '—');
}

export interface HierarchyNode {
  name: string;
  value?: number;
  children?: HierarchyNode[];
}

export function buildHierarchyTree(
  files: Fila[],
  levels: Camp[],
  valueCamp?: Camp,
): HierarchyNode[] {
  const rootMap = new Map<string, HierarchyNode>();

  for (const row of files) {
    let currentMap = rootMap;
    let currentNode: HierarchyNode | undefined;

    for (let i = 0; i < levels.length; i += 1) {
      const level = levels[i]!;
      const key = String(row[level.camp] ?? '—');
      let node = currentMap.get(key);
      if (!node) {
        node = { name: key };
        currentMap.set(key, node);
      }
      currentNode = node;

      if (i < levels.length - 1) {
        if (!node.children) node.children = [];
        const nextMap = new Map<string, HierarchyNode>();
        for (const child of node.children) {
          nextMap.set(child.name, child);
        }
        const nextKey = String(row[levels[i + 1]!.camp] ?? '—');
        if (!nextMap.has(nextKey)) {
          const created: HierarchyNode = { name: nextKey };
          node.children.push(created);
          nextMap.set(nextKey, created);
        }
        currentMap = nextMap;
      }
    }

    if (currentNode && valueCamp) {
      currentNode.value = (currentNode.value ?? 0) + toNumber(row[valueCamp.camp]);
    }
  }

  return Array.from(rootMap.values());
}
