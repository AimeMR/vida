import {
  axisLabelNumeric,
  baseChartOption,
  baseTooltip,
  type ChartBuilder,
  computeStaggerTiming,
  formatTooltipValue,
  getPrimaryX,
  getPrimaryY,
  toNumber,
} from './shared';

export const buildBarresAgrupades: ChartBuilder = (spec, ctx) => {
  const xCamp = getPrimaryX(spec);
  const yCamps = spec.codificacio.y ?? [];
  const serieCamp = spec.codificacio.serie;
  const horizontal = spec.opcions?.orientacio === 'horitzontal';
  const apilat = Boolean(spec.opcions?.apilat);
  const files = spec.dades.files;

  const rawCategories = Array.from(
    new Set(files.map((r) => String(xCamp ? (r[xCamp.camp] ?? '—') : '—'))),
  );
  // En horitzontal l'eix Y pinta l'índex 0 a baix: invertim perquè el primer grup quedi a dalt.
  const categories = horizontal ? [...rawCategories].reverse() : rawCategories;
  const totalGroups = categories.length;
  const timing = computeStaggerTiming(totalGroups);

  // Totes les sèries comparteixen exactament el mateix retard per índex de categoria (grup per grup).
  const groupDelay = (idx: number) => timing.delayFor(horizontal ? totalGroups - 1 - idx : idx);
  const barAnimation = {
    animation: true,
    animationEasing: 'cubicOut',
    animationDuration: timing.duration,
    animationDelay: groupDelay,
    animationDurationUpdate: 300,
    animationEasingUpdate: 'cubicOut',
  };

  let series: Array<Record<string, unknown>> = [];

  if (serieCamp && yCamps[0]) {
    const yCamp = yCamps[0];
    const groups = Array.from(new Set(files.map((r) => String(r[serieCamp.camp] ?? '—'))));
    series = groups.map((groupName) => ({
      name: groupName,
      type: 'bar',
      stack: apilat ? 'total' : undefined,
      barMaxWidth: 26,
      itemStyle: { borderRadius: apilat ? 0 : horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0] },
      ...barAnimation,
      data: categories.map((cat) => {
        const match = files.find(
          (r) =>
            String(r[xCamp!.camp] ?? '—') === cat && String(r[serieCamp.camp] ?? '—') === groupName,
        );
        return match ? toNumber(match[yCamp.camp]) : 0;
      }),
    }));
  } else {
    series = yCamps.map((yCamp) => ({
      name: yCamp.etiqueta,
      type: 'bar',
      stack: apilat ? 'total' : undefined,
      barMaxWidth: 26,
      itemStyle: { borderRadius: apilat ? 0 : horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0] },
      ...barAnimation,
      data: categories.map((cat) => {
        const match = files.find((r) => String(r[xCamp!.camp] ?? '—') === cat);
        return match ? toNumber(match[yCamp.camp]) : 0;
      }),
    }));
  }

  const primaryY = getPrimaryY(spec);
  const maxLabelLen = categories.reduce((max, label) => Math.max(max, label.length), 0);
  const rotateVerticalLabels = !horizontal && (totalGroups > 7 || maxLabelLen > 14);

  const categoryAxis = {
    type: 'category' as const,
    data: categories,
    axisLine: { lineStyle: { color: ctx.palette.borderSubtle } },
    axisLabel: horizontal
      ? {
          color: ctx.palette.textSecondary,
          width: 145,
          overflow: 'truncate' as const,
        }
      : {
          color: ctx.palette.textSecondary,
          interval: 0,
          rotate: rotateVerticalLabels ? 24 : 0,
          width: rotateVerticalLabels ? 110 : undefined,
          overflow: 'truncate' as const,
        },
  };
  const valueAxis = {
    type: 'value' as const,
    splitLine: { lineStyle: { color: ctx.palette.borderGrid } },
    axisLabel: { color: ctx.palette.textSecondary, formatter: axisLabelNumeric(primaryY) },
  };

  return {
    ...baseChartOption(ctx),
    animation: true,
    legend: { top: 0, textStyle: { color: ctx.palette.textSecondary } },
    grid: {
      top: 36,
      right: 20,
      bottom: rotateVerticalLabels ? 34 : 24,
      left: 20,
      containLabel: true,
    },
    tooltip: {
      ...baseTooltip(ctx),
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      valueFormatter: (val: unknown) => formatTooltipValue(val, primaryY),
    },
    xAxis: horizontal ? valueAxis : categoryAxis,
    yAxis: horizontal ? categoryAxis : valueAxis,
    series,
  };
};
