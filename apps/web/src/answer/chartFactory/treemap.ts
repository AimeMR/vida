import { formatValor } from '@/theme/format';

import {
  baseChartOption,
  baseTooltip,
  buildHierarchyTree,
  type ChartBuilder,
  getPrimaryX,
  getPrimaryY,
} from './shared';

export const buildTreemap: ChartBuilder = (spec, ctx) => {
  const yCamp = getPrimaryY(spec);
  const levels =
    spec.codificacio.jerarquia && spec.codificacio.jerarquia.length > 0
      ? spec.codificacio.jerarquia
      : getPrimaryX(spec)
        ? [getPrimaryX(spec)!]
        : [];

  const treeData = buildHierarchyTree(spec.dades.files, levels, yCamp);

  return {
    ...baseChartOption(ctx),
    tooltip: {
      ...baseTooltip(ctx),
      trigger: 'item',
      formatter: (params: { name: string; value?: number }) =>
        `<strong>${params.name}</strong>${params.value !== undefined ? `<br/>${formatValor(params.value, yCamp)}` : ''}`,
    },
    series: [
      {
        type: 'treemap',
        roam: false,
        breadcrumb: { show: levels.length > 1 },
        itemStyle: {
          borderColor: ctx.palette.surface,
          borderWidth: 2,
          gapWidth: 2,
          borderRadius: 6,
        },
        label: {
          show: true,
          color: ctx.palette.textPrimary,
          fontWeight: 600,
        },
        data: treeData,
      },
    ],
  };
};
