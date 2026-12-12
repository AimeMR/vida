import type { Camp } from '@/api/types';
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
  escapeHtml,
  formatTooltipValue,
  getPrimaryX,
  getPrimaryY,
  makeLinearGradient,
  toNumber,
} from './shared';

interface SeriesMatrixEntry {
  name: string;
  camp?: Camp;
  values: number[];
}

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

  // Construïm la matriu de sèries x categories.
  const matrix: SeriesMatrixEntry[] = [];
  if (serieCamp && yCamps[0]) {
    const yCamp = yCamps[0];
    const groups = Array.from(new Set(files.map((r) => String(r[serieCamp.camp] ?? '—'))));
    for (const groupName of groups) {
      matrix.push({
        name: groupName,
        camp: yCamp,
        values: categories.map((cat) => {
          const match = files.find(
            (r) =>
              String(r[xCamp!.camp] ?? '—') === cat &&
              String(r[serieCamp.camp] ?? '—') === groupName,
          );
          return match ? toNumber(match[yCamp.camp]) : 0;
        }),
      });
    }
  } else {
    for (const yCamp of yCamps) {
      matrix.push({
        name: yCamp.etiqueta,
        camp: yCamp,
        values: categories.map((cat) => {
          const match = files.find((r) => String(r[xCamp!.camp] ?? '—') === cat);
          return match ? toNumber(match[yCamp.camp]) : 0;
        }),
      });
    }
  }

  const seriesCount = matrix.length;
  const primaryY = getPrimaryY(spec);
  const { palette, fontScale } = ctx;

  const orbeColor = palette.isDark ? palette.accentPrimary : '#f59e0b';
  const coralColor = palette.isDark ? '#ec6b60' : palette.errorSoft;

  // Comprova si totes les sèries comparteixen unitat/tipus per poder mostrar totals coherents.
  const sameUnit =
    Boolean(serieCamp) ||
    matrix.every(
      (entry) =>
        entry.camp?.tipus === matrix[0]?.camp?.tipus &&
        entry.camp?.unitat === matrix[0]?.camp?.unitat,
    );

  // Totals per grup i índex de la sèrie superior visible (per arrodonir el remat en mode apilat).
  const groupTotals = categories.map((_, gIdx) =>
    matrix.reduce((sum, entry) => sum + (entry.values[gIdx] ?? 0), 0),
  );
  const groupAllNonNegative = categories.map((_, gIdx) =>
    matrix.every((entry) => (entry.values[gIdx] ?? 0) >= 0),
  );
  const topStackSeriesIdx = categories.map((_, gIdx) => {
    for (let sIdx = seriesCount - 1; sIdx >= 0; sIdx -= 1) {
      if ((matrix[sIdx]?.values[gIdx] ?? 0) > 0) return sIdx;
    }
    return seriesCount - 1;
  });

  // Detecta màxim (Orbe) i mínim (Coral):
  // - En apilat: sobre els totals de cada grup (si >= 3 grups amb rang real).
  // - En agrupat: sobre totes les barres individuals (si >= 3 cel·les amb rang real).
  let maxTarget: { g: number; s: number } | null = null;
  let minTarget: { g: number; s: number } | null = null;

  if (apilat && totalGroups >= 3) {
    let bestMax = -Infinity;
    let bestMin = Infinity;
    let maxG = -1;
    let minG = -1;
    for (let gIdx = 0; gIdx < totalGroups; gIdx += 1) {
      const total = groupTotals[gIdx] ?? 0;
      if (horizontal ? total >= bestMax : total > bestMax) {
        bestMax = total;
        maxG = gIdx;
      }
      if (horizontal ? total < bestMin : total <= bestMin) {
        bestMin = total;
        minG = gIdx;
      }
    }
    if (bestMax > bestMin && maxG >= 0 && minG >= 0 && maxG !== minG) {
      maxTarget = { g: maxG, s: topStackSeriesIdx[maxG] ?? seriesCount - 1 };
      minTarget = { g: minG, s: topStackSeriesIdx[minG] ?? seriesCount - 1 };
    }
  } else if (!apilat && totalGroups * seriesCount >= 3) {
    let bestMax = -Infinity;
    let bestMin = Infinity;
    let maxCell: { g: number; s: number } | null = null;
    let minCell: { g: number; s: number } | null = null;
    for (let gIdx = 0; gIdx < totalGroups; gIdx += 1) {
      for (let sIdx = 0; sIdx < seriesCount; sIdx += 1) {
        const val = matrix[sIdx]?.values[gIdx] ?? 0;
        if (horizontal ? val >= bestMax : val > bestMax) {
          bestMax = val;
          maxCell = { g: gIdx, s: sIdx };
        }
        if (horizontal ? val < bestMin : val <= bestMin) {
          bestMin = val;
          minCell = { g: gIdx, s: sIdx };
        }
      }
    }
    if (
      bestMax > bestMin &&
      maxCell &&
      minCell &&
      (maxCell.g !== minCell.g || maxCell.s !== minCell.s)
    ) {
      maxTarget = maxCell;
      minTarget = minCell;
    }
  }

  const hasExtremes = Boolean(maxTarget && minTarget);

  const formatDirectValue = (val: number, camp?: Camp): string => {
    if (camp?.tipus === 'percentatge') return `${formatCompacte(val)} %`;
    return formatCompacte(val);
  };

  // Evita saturar d'etiquetes quan hi ha moltes barres agrupades; els extrems sempre es mostren.
  const totalCells = totalGroups * seriesCount;
  const showStackedLabels = apilat && (horizontal ? totalGroups <= 24 : totalGroups <= 14);
  const showAllGroupedLabels = !apilat && (horizontal ? totalCells <= 18 : totalCells <= 12);
  const showPrimarySeriesLabels =
    !apilat && !showAllGroupedLabels && (horizontal ? totalGroups <= 16 : totalGroups <= 10);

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

  const labelFontSize = Math.round(11.5 * fontScale);
  const dotFontSize = Math.round(10 * fontScale);

  const series = matrix.map((entry, sIdx) => {
    const baseColor = palette.series[sIdx % palette.series.length] ?? '#5ac496';

    const data = entry.values.map((val, gIdx) => {
      const isNegative = val < 0;
      const isTopStack = apilat && topStackSeriesIdx[gIdx] === sIdx;
      const isMax = Boolean(maxTarget && maxTarget.g === gIdx && maxTarget.s === sIdx);
      const isMin = Boolean(minTarget && minTarget.g === gIdx && minTarget.s === sIdx);
      const isExtreme = isMax || isMin;
      const extremeColor = isMax ? orbeColor : coralColor;

      const gradDir = horizontal ? (isNegative ? 'left' : 'right') : isNegative ? 'down' : 'up';

      const fill = makeLinearGradient(
        gradDir,
        colorWithAlpha(baseColor, palette.isDark ? 0.5 : 0.62),
        baseColor,
      );

      let borderRadius: number | number[] = 0;
      if (!apilat || isTopStack) {
        borderRadius = horizontal
          ? isNegative
            ? [6, 0, 0, 6]
            : [0, 6, 6, 0]
          : isNegative
            ? [0, 0, 6, 6]
            : [6, 6, 0, 0];
      }

      const itemStyle: Record<string, unknown> = {
        color: fill,
        borderRadius,
      };

      if (!apilat && isExtreme) {
        itemStyle['borderColor'] = extremeColor;
        itemStyle['borderWidth'] = 1.8;
        itemStyle['shadowBlur'] = 9;
        itemStyle['shadowColor'] = colorWithAlpha(extremeColor, palette.isDark ? 0.42 : 0.28);
      } else if (apilat && !isTopStack) {
        itemStyle['borderColor'] = palette.surface;
        itemStyle['borderWidth'] = 1;
      }

      const labelPos = horizontal
        ? isNegative
          ? ('left' as const)
          : ('right' as const)
        : isNegative
          ? ('bottom' as const)
          : ('top' as const);

      let label: Record<string, unknown> = { show: false };

      if (apilat) {
        if (isTopStack && (showStackedLabels || isExtreme)) {
          const totalText = formatDirectValue(groupTotals[gIdx] ?? 0, entry.camp ?? primaryY);
          if (isExtreme) {
            label = {
              show: true,
              position: labelPos,
              distance: 5,
              formatter: horizontal ? `{dot|●} {val|${totalText}}` : `{val|${totalText}}\n{dot|●}`,
              rich: {
                dot: {
                  color: extremeColor,
                  fontSize: dotFontSize,
                  lineHeight: Math.round(12 * fontScale),
                  align: 'center',
                  textShadowBlur: 6,
                  textShadowColor: colorWithAlpha(extremeColor, 0.55),
                },
                val: {
                  color: palette.textPrimary,
                  fontWeight: 700,
                  fontSize: labelFontSize,
                  lineHeight: Math.round(14 * fontScale),
                  align: 'center',
                },
              },
            };
          } else {
            label = {
              show: true,
              position: labelPos,
              distance: 6,
              formatter: () => totalText,
              color: palette.textSecondary,
              fontWeight: 600,
              fontSize: labelFontSize,
            };
          }
        }
      } else if (isExtreme) {
        const valText = formatDirectValue(val, entry.camp ?? primaryY);
        label = {
          show: true,
          position: labelPos,
          distance: 4,
          formatter: horizontal ? `{dot|●} {val|${valText}}` : `{val|${valText}}\n{dot|●}`,
          rich: {
            dot: {
              color: extremeColor,
              fontSize: dotFontSize,
              lineHeight: Math.round(12 * fontScale),
              align: 'center',
              textShadowBlur: 6,
              textShadowColor: colorWithAlpha(extremeColor, 0.55),
            },
            val: {
              color: palette.textPrimary,
              fontWeight: 700,
              fontSize: labelFontSize,
              lineHeight: Math.round(14 * fontScale),
              align: 'center',
            },
          },
        };
      } else if (showAllGroupedLabels || (showPrimarySeriesLabels && sIdx === 0)) {
        label = {
          show: true,
          position: labelPos,
          distance: 5,
          formatter: () => formatDirectValue(val, entry.camp ?? primaryY),
          color: palette.textSecondary,
          fontWeight: 600,
          fontSize: labelFontSize,
        };
      }

      return {
        value: val,
        itemStyle,
        label,
      };
    });

    return {
      name: entry.name,
      type: 'bar' as const,
      stack: apilat ? 'total' : undefined,
      barMaxWidth: apilat ? 34 : 24,
      barGap: '14%',
      itemStyle: { color: baseColor },
      emphasis: {
        itemStyle: {
          shadowBlur: 10,
          shadowColor: colorWithAlpha(baseColor, palette.isDark ? 0.36 : 0.24),
        },
      },
      ...barAnimation,
      data,
    };
  });

  const maxLabelLen = categories.reduce((max, label) => Math.max(max, label.length), 0);
  const rotateVerticalLabels = !horizontal && (totalGroups > 7 || maxLabelLen > 14);

  const categoryAxis = {
    type: 'category' as const,
    data: categories,
    axisTick: { show: false },
    axisLine: { lineStyle: { color: palette.borderSubtle } },
    axisLabel: horizontal
      ? {
          color: palette.textSecondary,
          width: 145,
          overflow: 'truncate' as const,
          margin: 12,
        }
      : {
          color: palette.textSecondary,
          interval: 0,
          rotate: rotateVerticalLabels ? 24 : 0,
          width: rotateVerticalLabels ? 110 : undefined,
          overflow: 'truncate' as const,
          margin: 10,
        },
  };

  const valueAxis = {
    type: 'value' as const,
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: dashedSplitLine(palette),
    axisLabel: { color: palette.textSecondary, formatter: axisLabelNumeric(primaryY) },
  };

  const hoverBandColor = palette.isDark
    ? 'rgba(255, 255, 255, 0.045)'
    : 'rgba(236, 229, 213, 0.35)';

  const legendFontSize = Math.round(11.5 * fontScale);
  const extremesTitle = hasExtremes
    ? {
        right: 10,
        top: 2,
        text: `{dotMax|●} {lbl|${TEXTOS_COMU.grafic.maxim}}   {dotMin|●} {lbl|${TEXTOS_COMU.grafic.minim}}`,
        textStyle: {
          rich: {
            dotMax: { color: orbeColor, fontSize: legendFontSize, lineHeight: 16 },
            dotMin: { color: coralColor, fontSize: legendFontSize, lineHeight: 16 },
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
    title: extremesTitle,
    legend: {
      top: 0,
      left: 0,
      right: hasExtremes ? 140 : 0,
      type: 'scroll',
      icon: 'circle',
      itemWidth: 8,
      itemHeight: 8,
      itemGap: 14,
      textStyle: { color: palette.textSecondary, fontSize: Math.round(12 * fontScale) },
    },
    grid: {
      top: horizontal ? 38 : 48,
      right: horizontal ? 62 : 20,
      bottom: rotateVerticalLabels ? 36 : 24,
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
        const gIdx = first?.dataIndex ?? -1;
        if (gIdx < 0 || gIdx >= totalGroups) return '';

        const cat = categories[gIdx] ?? '—';
        const total = groupTotals[gIdx] ?? 0;
        const showTotal = sameUnit && groupAllNonNegative[gIdx] && total > 0 && seriesCount > 1;
        const groupIsMax = apilat && maxTarget?.g === gIdx;
        const groupIsMin = apilat && minTarget?.g === gIdx;

        const headerBadge = groupIsMax
          ? ` · ${TEXTOS_COMU.grafic.maxim}`
          : groupIsMin
            ? ` · ${TEXTOS_COMU.grafic.minim}`
            : '';

        const rowsHtml = matrix
          .map((entry, sIdx) => {
            const val = entry.values[gIdx] ?? 0;
            const col = palette.series[sIdx % palette.series.length] ?? '#5ac496';
            const cellIsMax = !apilat && maxTarget?.g === gIdx && maxTarget?.s === sIdx;
            const cellIsMin = !apilat && minTarget?.g === gIdx && minTarget?.s === sIdx;
            const pctText =
              showTotal && primaryY?.tipus !== 'percentatge'
                ? `<span style="color:${escapeHtml(palette.textSecondary)};font-size:0.88em;min-width:34px;text-align:right">${escapeHtml(formatPercentatge((val / total) * 100))}</span>`
                : '';
            const badgeDot = cellIsMax
              ? `<span style="color:${escapeHtml(orbeColor)};font-weight:700;font-size:0.85em">${escapeHtml(TEXTOS_COMU.grafic.maxim)}</span>`
              : cellIsMin
                ? `<span style="color:${escapeHtml(coralColor)};font-weight:700;font-size:0.85em">${escapeHtml(TEXTOS_COMU.grafic.minim)}</span>`
                : '';

            return [
              `<div style="display:flex;align-items:center;gap:6px;margin-top:4px">`,
              `<span style="width:8px;height:8px;border-radius:999px;background:${escapeHtml(col)};display:inline-block;flex-shrink:0"></span>`,
              `<span style="color:${escapeHtml(palette.textSecondary)}">${escapeHtml(entry.name)}</span>`,
              badgeDot,
              `<strong style="margin-left:auto;font-variant-numeric:tabular-nums;color:${escapeHtml(palette.textPrimary)}">${escapeHtml(formatTooltipValue(val, entry.camp ?? primaryY))}</strong>`,
              pctText,
              `</div>`,
            ].join('');
          })
          .join('');

        return [
          `<div style="min-width:176px">`,
          `<div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding-bottom:4px;margin-bottom:2px;border-bottom:1px solid ${escapeHtml(palette.borderSubtle)}">`,
          `<strong style="color:${escapeHtml(palette.textPrimary)}">${escapeHtml(cat)}${escapeHtml(headerBadge)}</strong>`,
          showTotal
            ? `<span style="font-size:0.9em;color:${escapeHtml(palette.textSecondary)};font-variant-numeric:tabular-nums">${escapeHtml(TEXTOS_COMU.grafic.total)} ${escapeHtml(formatTooltipValue(total, primaryY))}</span>`
            : '',
          `</div>`,
          rowsHtml,
          `</div>`,
        ].join('');
      },
    },
    xAxis: horizontal ? valueAxis : categoryAxis,
    yAxis: horizontal ? categoryAxis : valueAxis,
    series,
  };
};
