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

export type ChartBuilder = (spec: ChartSpec, ctx: ChartFactoryContext) => EChartsOption;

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
  return {
    backgroundColor: ctx.palette.surface,
    borderColor: ctx.palette.borderSubtle,
    borderWidth: 1,
    textStyle: {
      color: ctx.palette.textPrimary,
      fontFamily: 'Nunito, ui-sans-serif, system-ui, sans-serif',
      fontSize,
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
