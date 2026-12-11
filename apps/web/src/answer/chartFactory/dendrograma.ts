import { formatValor } from '@/theme/format';

import {
  baseChartOption,
  baseTooltip,
  buildHierarchyTree,
  type ChartBuilder,
  getPrimaryX,
  getPrimaryY,
} from './shared';

export const buildDendrograma: ChartBuilder = (spec, ctx) => {
  const yCamp = getPrimaryY(spec);
  const levels =
    spec.codificacio.jerarquia && spec.codificacio.jerarquia.length > 0
      ? spec.codificacio.jerarquia
      : getPrimaryX(spec)
        ? [getPrimaryX(spec)!]
        : [];

  const children = buildHierarchyTree(spec.dades.files, levels, yCamp);
  const root = {
    name: spec.titol,
    children,
  };
  const orient = spec.opcions?.orientacio === 'vertical' ? 'TB' : 'LR';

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
        type: 'tree',
        data: [root],
        orient,
        top: '8%',
        left: '12%',
        bottom: '8%',
        right: '20%',
        symbolSize: 10,
        itemStyle: {
          color: ctx.palette.series[0],
          borderColor: ctx.palette.textPrimary,
        },
        lineStyle: {
          color: ctx.palette.borderSubtle,
          width: 1.5,
        },
        label: {
          position: orient === 'TB' ? 'top' : 'left',
          verticalAlign: 'middle',
          align: orient === 'TB' ? 'center' : 'right',
          color: ctx.palette.textPrimary,
        },
        leaves: {
          label: {
            position: orient === 'TB' ? 'bottom' : 'right',
            verticalAlign: 'middle',
            align: orient === 'TB' ? 'center' : 'left',
          },
        },
        expandAndCollapse: true,
        animationDuration: 350,
      },
    ],
  };
};
