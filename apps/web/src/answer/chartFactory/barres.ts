import { formatCompacte, formatPercentatge } from '@/theme/format';
import { TEXTOS_COMU } from '@/theme/textos/comu';

import {
  axisLabelNumeric,
  baseChartOption,
  baseTooltip,
  type ChartBuilder,
  colorWithAlpha,
  computeStaggerTiming,
  dashedSplitLine,
  type EChartsOption,
  formatTooltipValue,
  getPrimaryX,
  getPrimaryY,
  makeLinearGradient,
  type ReferenciaGrafic,
  renderRichTooltipCard,
  sortRowsByOption,
  toNumber,
} from './shared';

type BarRole = 'max' | 'min' | 'mid';

interface BarStyleRoles {
  orbeStart: string;
  orbeEnd: string;
  mintColor: string;
  coralStart: string;
  coralEnd: string;
}

function resolveBarPalette(
  isDark: boolean,
  mint: string,
  amber: string,
  accent: string,
  coral: string,
): BarStyleRoles {
  return {
    orbeStart: amber,
    orbeEnd: isDark ? accent : '#f59e0b',
    mintColor: mint,
    coralStart: isDark ? '#d45247' : '#d14b41',
    coralEnd: isDark ? '#ec6b60' : coral,
  };
}

export const buildBarres: ChartBuilder = (spec, ctx) => {
  const xCamp = getPrimaryX(spec);
  const yCamp = getPrimaryY(spec);
  const horizontal = spec.opcions?.orientacio === 'horitzontal';

  const rows = sortRowsByOption(spec.dades.files, yCamp?.camp, spec.opcions?.ordre);
  const ordered = horizontal ? [...rows].reverse() : rows;

  const categories = ordered.map((r) => String(xCamp ? (r[xCamp.camp] ?? '—') : '—'));
  const values = ordered.map((r) => (yCamp ? toNumber(r[yCamp.camp]) : 0));

  const totalBars = categories.length;
  const timing = computeStaggerTiming(totalBars);
  const maxLabelLen = categories.reduce((max, label) => Math.max(max, label.length), 0);
  const rotateVerticalLabels = !horizontal && (totalBars > 7 || maxLabelLen > 14);
  const showValueLabels = horizontal ? totalBars <= 24 : totalBars <= 14;

  // Destaca màxim (Orbe) i mínim (Coral) només quan hi ha >= 3 barres amb rang real.
  let maxIdx = -1;
  let minIdx = -1;
  if (totalBars >= 3) {
    let bestMax = -Infinity;
    let bestMin = Infinity;
    for (let i = 0; i < totalBars; i += 1) {
      const v = values[i] ?? 0;
      // En horitzontal, els índexs superiors estan a dalt: preferim el més amunt en cas d'empat de màxim.
      if (horizontal ? v >= bestMax : v > bestMax) {
        bestMax = v;
        maxIdx = i;
      }
      if (horizontal ? v < bestMin : v <= bestMin) {
        bestMin = v;
        minIdx = i;
      }
    }
    if (bestMax <= bestMin || maxIdx === minIdx) {
      maxIdx = -1;
      minIdx = -1;
    }
  }
  const hasExtremes = maxIdx >= 0 && minIdx >= 0;

  // Rànquing real per valor (1 = major) per al tooltip editorial.
  const rankByIdx = new Array<number>(totalBars).fill(1);
  const sortedIndices = values.map((val, idx) => ({ val, idx })).sort((a, b) => b.val - a.val);
  sortedIndices.forEach((entry, rankIdx) => {
    rankByIdx[entry.idx] = rankIdx + 1;
  });

  const allNonNegative = values.every((v) => v >= 0);
  const totalPositiveSum = allNonNegative ? values.reduce((acc, v) => acc + v, 0) : 0;

  const { palette, fontScale } = ctx;
  const baseMint = palette.series[0] ?? '#5ac496';
  const colors = resolveBarPalette(
    palette.isDark,
    baseMint,
    palette.amberSeries,
    palette.accentPrimary,
    palette.errorSoft,
  );

  const roleOf = (idx: number): BarRole => {
    if (!hasExtremes) return 'mid';
    if (idx === maxIdx) return 'max';
    if (idx === minIdx) return 'min';
    return 'mid';
  };

  const dotColorOf = (role: BarRole): string => {
    if (role === 'max') return colors.orbeEnd;
    if (role === 'min') return colors.coralEnd;
    return colors.mintColor;
  };

  const formatDirectLabel = (val: number): string => {
    if (yCamp?.tipus === 'percentatge') return `${formatCompacte(val)} %`;
    return formatCompacte(val);
  };

  const labelFontSize = Math.round(11.5 * fontScale);
  const seriesData = values.map((val, idx) => {
    const role = roleOf(idx);
    const isNegative = val < 0;
    const isExtreme = role !== 'mid';
    const gradDirection = horizontal ? (isNegative ? 'left' : 'right') : isNegative ? 'down' : 'up';

    const fill =
      role === 'max'
        ? makeLinearGradient(gradDirection, colorWithAlpha(colors.orbeStart, 0.84), colors.orbeEnd)
        : role === 'min'
          ? makeLinearGradient(
              gradDirection,
              colorWithAlpha(colors.coralStart, 0.82),
              colors.coralEnd,
            )
          : makeLinearGradient(
              gradDirection,
              colorWithAlpha(colors.mintColor, palette.isDark ? 0.52 : 0.62),
              colors.mintColor,
            );

    const borderRadius = horizontal
      ? isNegative
        ? [8, 0, 0, 8]
        : [0, 8, 8, 0]
      : isNegative
        ? [0, 0, 8, 8]
        : [8, 8, 0, 0];

    const shadowBlur = role === 'max' ? 10 : role === 'min' ? 9 : 0;
    const shadowColor =
      role === 'max'
        ? colorWithAlpha(colors.orbeEnd, palette.isDark ? 0.42 : 0.28)
        : role === 'min'
          ? colorWithAlpha(colors.coralEnd, palette.isDark ? 0.38 : 0.24)
          : 'transparent';

    return {
      value: val,
      itemStyle: {
        color: fill,
        borderRadius,
        shadowBlur,
        shadowColor,
      },
      label: showValueLabels
        ? {
            show: true,
            position: horizontal
              ? isNegative
                ? ('left' as const)
                : ('right' as const)
              : isNegative
                ? ('bottom' as const)
                : ('top' as const),
            distance: 7,
            formatter: () => formatDirectLabel(val),
            color: isExtreme ? palette.textPrimary : palette.textSecondary,
            fontWeight: isExtreme ? 700 : 600,
            fontSize: labelFontSize,
          }
        : { show: false },
    };
  });

  const axisFontSize = Math.round(12 * fontScale);
  const categoryAxisRich = {
    extreme: {
      color: palette.textPrimary,
      fontWeight: 700,
      fontSize: axisFontSize,
    },
    normal: {
      color: palette.textSecondary,
      fontWeight: 500,
      fontSize: axisFontSize,
    },
  };

  const formatCategoryLabel = (label: string, idx: number): string => {
    const isExtreme = roleOf(idx) !== 'mid';
    const clean = label.replaceAll('{', '(').replaceAll('}', ')');
    return isExtreme ? `{extreme|${clean}}` : `{normal|${clean}}`;
  };

  const categoryAxis = {
    type: 'category' as const,
    data: categories,
    axisTick: { show: false },
    axisLine: { lineStyle: { color: palette.borderSubtle } },
    axisLabel: horizontal
      ? {
          color: palette.textSecondary,
          width: 155,
          overflow: 'truncate' as const,
          margin: 12,
          formatter: formatCategoryLabel,
          rich: categoryAxisRich,
        }
      : {
          color: palette.textSecondary,
          interval: 0,
          rotate: rotateVerticalLabels ? 28 : 0,
          width: rotateVerticalLabels ? 112 : undefined,
          overflow: 'truncate' as const,
          margin: 10,
          formatter: formatCategoryLabel,
          rich: categoryAxisRich,
        },
  };

  const valueAxis = {
    type: 'value' as const,
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: dashedSplitLine(palette),
    axisLabel: {
      color: palette.textSecondary,
      formatter: axisLabelNumeric(yCamp),
    },
  };

  const hoverBandColor = palette.isDark
    ? 'rgba(255, 255, 255, 0.045)'
    : 'rgba(236, 229, 213, 0.35)';

  const legendFontSize = Math.round(11.5 * fontScale);
  const microLegendTitle = hasExtremes
    ? {
        right: 12,
        top: 0,
        text: `{dotMax|●} {lbl|${TEXTOS_COMU.grafic.maxim}}   {dotMid|●} {lbl|${TEXTOS_COMU.grafic.resta}}   {dotMin|●} {lbl|${TEXTOS_COMU.grafic.minim}}`,
        textStyle: {
          rich: {
            dotMax: { color: colors.orbeEnd, fontSize: legendFontSize, lineHeight: 16 },
            dotMid: { color: colors.mintColor, fontSize: legendFontSize, lineHeight: 16 },
            dotMin: { color: colors.coralEnd, fontSize: legendFontSize, lineHeight: 16 },
            lbl: {
              color: palette.textSecondary,
              fontSize: legendFontSize,
              fontWeight: 600,
              lineHeight: 16,
            },
          },
        },
      }
    : undefined;

  return {
    ...baseChartOption(ctx),
    animation: true,
    title: microLegendTitle,
    grid: {
      top: hasExtremes ? (horizontal ? 32 : 42) : horizontal ? 18 : 28,
      right: horizontal && showValueLabels ? 56 : 24,
      bottom: rotateVerticalLabels ? 38 : 26,
      left: 16,
      containLabel: true,
    },
    tooltip: {
      ...baseTooltip(ctx),
      trigger: 'axis',
      axisPointer: {
        type: 'shadow',
        shadowStyle: { color: hoverBandColor },
      },
      formatter: (params: unknown) => {
        const list = Array.isArray(params) ? params : [params];
        const first = list[0] as { dataIndex?: number } | undefined;
        const idx = first?.dataIndex ?? -1;
        if (idx < 0 || idx >= totalBars) return '';

        const role = roleOf(idx);
        const val = values[idx] ?? 0;
        const cat = categories[idx] ?? '—';
        const rank = rankByIdx[idx] ?? 1;

        const metaParts: string[] = [TEXTOS_COMU.grafic.posicio(rank, totalBars)];
        if (role === 'max') metaParts.push(TEXTOS_COMU.grafic.maxim);
        if (role === 'min') metaParts.push(TEXTOS_COMU.grafic.minim);
        if (totalPositiveSum > 0 && yCamp?.tipus !== 'percentatge') {
          metaParts.push(formatPercentatge((val / totalPositiveSum) * 100));
        }

        return renderRichTooltipCard({
          color: dotColorOf(role),
          title: cat,
          valueText: formatTooltipValue(val, yCamp),
          subtitle: metaParts.join(' · '),
          palette,
        });
      },
    },
    xAxis: horizontal ? valueAxis : categoryAxis,
    yAxis: horizontal ? categoryAxis : valueAxis,
    series: [
      {
        name: yCamp?.etiqueta ?? '',
        type: 'bar',
        data: seriesData,
        barMaxWidth: 30,
        emphasis: {
          focus: 'self',
          itemStyle: {
            shadowBlur: 14,
          },
        },
        blur: {
          itemStyle: {
            opacity: 0.38,
          },
          label: {
            opacity: 0.45,
          },
        },
        animation: true,
        animationEasing: 'cubicOut',
        animationDuration: timing.duration,
        animationDelay: (idx: number) => timing.delayFor(horizontal ? totalBars - 1 - idx : idx),
        animationDurationUpdate: 300,
        animationEasingUpdate: 'cubicOut',
      },
    ],
  };
};

/**
 * Añade al gráfico de barras la línea con el valor que afirma el usuario (A30, `docs/23` §7).
 * No calcula nada: dibuja `referencia.valor` y abre el eje para que la línea quepa.
 */
export function ambReferencia(
  option: EChartsOption,
  referencia: ReferenciaGrafic,
  horizontal: boolean,
  color: string,
): EChartsOption {
  const series = Array.isArray(option.series) ? option.series : [option.series];
  const [primera, ...resta] = series as Array<Record<string, unknown>>;
  if (!primera) return option;
  const eixValor = horizontal ? 'xAxis' : 'yAxis';
  const eix = option[eixValor];
  const ambMax = (e: unknown) => ({
    ...(e as Record<string, unknown>),
    max: (v: { max: number }) => Math.max(v.max, referencia.valor),
  });
  return {
    ...option,
    [eixValor]: Array.isArray(eix) ? eix.map(ambMax) : ambMax(eix),
    series: [
      {
        ...primera,
        markLine: {
          silent: true,
          symbol: 'none',
          lineStyle: { type: 'dashed', width: 2, color },
          label: {
            formatter: referencia.etiqueta,
            position: 'insideEndTop',
            color,
            fontWeight: 'bold',
          },
          data: [horizontal ? { xAxis: referencia.valor } : { yAxis: referencia.valor }],
        },
      },
      ...resta,
    ],
  };
}
