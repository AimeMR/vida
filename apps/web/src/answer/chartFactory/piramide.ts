import { formatCompacte, formatEnter, formatPercentatge } from '@/theme/format';
import { TEXTOS_COMU } from '@/theme/textos/comu';

import {
  baseChartOption,
  baseTooltip,
  type ChartBuilder,
  colorWithAlpha,
  computeNiceAxisMax,
  computeStaggerTiming,
  dashedSplitLine,
  escapeHtml,
  makeLinearGradient,
  toNumber,
} from './shared';

// Piràmide d'edats: homes en negatiu (esquerra), dones en positiu (dreta).
// Combina eix simètric centrat al 0, marques mirall d'asimetria del sexe oposat i xifres directes a cada barra.
export const buildPiramide: ChartBuilder = (spec, ctx) => {
  const files = spec.dades.files;
  const groups = files.map((r) => String(r['grup_edat'] ?? '—'));
  const homesAbs = files.map((r) => Math.abs(toNumber(r['homes'])));
  const homesNeg = homesAbs.map((v) => -v);
  const donesAbs = files.map((r) => Math.abs(toNumber(r['dones'])));

  const totalGroups = groups.length;
  const totalHomes = homesAbs.reduce((acc, v) => acc + v, 0);
  const totalDones = donesAbs.reduce((acc, v) => acc + v, 0);
  const grandTotal = totalHomes + totalDones;

  let maxCohortIdx = -1;
  let maxCohortTotal = -1;
  let maxSingleSide = 0;
  for (let i = 0; i < totalGroups; i += 1) {
    const h = homesAbs[i] ?? 0;
    const d = donesAbs[i] ?? 0;
    if (h > maxSingleSide) maxSingleSide = h;
    if (d > maxSingleSide) maxSingleSide = d;
    if (h + d > maxCohortTotal) {
      maxCohortTotal = h + d;
      maxCohortIdx = i;
    }
  }

  // Marges simètrics al voltant de 0 amb espai extra als extrems per a les etiquetes directes.
  const axisBound = computeNiceAxisMax(maxSingleSide * 1.16);
  const timing = computeStaggerTiming(totalGroups);
  const { palette, fontScale } = ctx;

  const homesColor = palette.series[1] ?? '#6eaeeb';
  const donesColor = palette.series[2] ?? '#f29b72';

  const homesFill = makeLinearGradient(
    'left',
    colorWithAlpha(homesColor, palette.isDark ? 0.5 : 0.62),
    homesColor,
  );
  const donesFill = makeLinearGradient(
    'right',
    colorWithAlpha(donesColor, palette.isDark ? 0.5 : 0.62),
    donesColor,
  );

  const homesPct = grandTotal > 0 ? formatPercentatge((totalHomes / grandTotal) * 100) : null;
  const donesPct = grandTotal > 0 ? formatPercentatge((totalDones / grandTotal) * 100) : null;
  const homesLegendName = homesPct
    ? `${TEXTOS_COMU.grafic.homes} (${homesPct})`
    : TEXTOS_COMU.grafic.homes;
  const donesLegendName = donesPct
    ? `${TEXTOS_COMU.grafic.dones} (${donesPct})`
    : TEXTOS_COMU.grafic.dones;

  const showDirectLabels = totalGroups <= 22;
  const labelFontSize = Math.round((totalGroups > 12 ? 10.5 : 11.5) * fontScale);
  const mirrorMarkHeight = totalGroups > 14 ? 9 : totalGroups > 10 ? 11 : 14;
  const labelBg = colorWithAlpha(palette.surface, 0.86);

  const hoverBandColor = palette.isDark
    ? 'rgba(255, 255, 255, 0.045)'
    : 'rgba(236, 229, 213, 0.36)';

  const barAnimation = {
    animation: true,
    animationEasing: 'cubicOut',
    animationDuration: timing.duration,
    animationDelay: (idx: number) => timing.delayFor(idx),
    animationDurationUpdate: 300,
    animationEasingUpdate: 'cubicOut',
  };

  // Marques mirall: projecten el valor del sexe oposat damunt l'altra banda per veure l'asimetria.
  const mirrorOnHomesSide = donesAbs.map((d) => (d > 0 ? -d : null));
  const mirrorOnDonesSide = homesAbs.map((h) => (h > 0 ? h : null));
  const mirrorDelay = (idx: number) => timing.delayFor(idx) + Math.round(timing.duration * 0.45);

  return {
    ...baseChartOption(ctx),
    animation: true,
    legend: {
      top: 0,
      left: 'center',
      selectedMode: false,
      icon: 'circle',
      itemWidth: 8,
      itemHeight: 8,
      itemGap: 18,
      data: [
        { name: homesLegendName, itemStyle: { color: homesColor, borderWidth: 0 } },
        { name: donesLegendName, itemStyle: { color: donesColor, borderWidth: 0 } },
      ],
      textStyle: { color: palette.textSecondary, fontSize: Math.round(12 * fontScale) },
    },
    grid: {
      top: 36,
      right: 22,
      bottom: 26,
      left: 14,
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
        if (idx < 0 || idx >= totalGroups) return '';

        const band = groups[idx] ?? '—';
        const h = homesAbs[idx] ?? 0;
        const d = donesAbs[idx] ?? 0;
        const sum = h + d;
        const pctH = sum > 0 ? formatPercentatge((h / sum) * 100) : '0 %';
        const pctD = sum > 0 ? formatPercentatge((d / sum) * 100) : '0 %';
        const diff = d - h;
        const diffHtml =
          diff !== 0
            ? `<div style="font-size:0.88em;color:${escapeHtml(palette.textSecondary)};margin-top:4px;padding-top:3px;border-top:1px dashed ${escapeHtml(palette.borderSubtle)}">${diff > 0 ? `+${escapeHtml(formatEnter(diff))} ${escapeHtml(TEXTOS_COMU.grafic.dones.toLowerCase())}` : `+${escapeHtml(formatEnter(Math.abs(diff)))} ${escapeHtml(TEXTOS_COMU.grafic.homes.toLowerCase())}`}</div>`
            : '';

        return [
          `<div style="min-width:188px">`,
          `<div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding-bottom:4px;margin-bottom:3px;border-bottom:1px solid ${escapeHtml(palette.borderSubtle)}">`,
          `<strong style="color:${escapeHtml(palette.textPrimary)}">${escapeHtml(band)}</strong>`,
          `<span style="font-size:0.9em;color:${escapeHtml(palette.textSecondary)};font-variant-numeric:tabular-nums">${escapeHtml(TEXTOS_COMU.grafic.total)} ${escapeHtml(formatEnter(sum))}</span>`,
          `</div>`,
          `<div style="display:flex;align-items:center;gap:6px;margin-top:3px">`,
          `<span style="width:8px;height:8px;border-radius:999px;background:${escapeHtml(homesColor)};display:inline-block;flex-shrink:0"></span>`,
          `<span style="color:${escapeHtml(palette.textSecondary)}">${escapeHtml(TEXTOS_COMU.grafic.homes)}</span>`,
          `<strong style="margin-left:auto;font-variant-numeric:tabular-nums;color:${escapeHtml(palette.textPrimary)}">${escapeHtml(formatEnter(h))}</strong>`,
          `<span style="color:${escapeHtml(palette.textSecondary)};font-size:0.88em;min-width:38px;text-align:right">${escapeHtml(pctH)}</span>`,
          `</div>`,
          `<div style="display:flex;align-items:center;gap:6px;margin-top:3px">`,
          `<span style="width:8px;height:8px;border-radius:999px;background:${escapeHtml(donesColor)};display:inline-block;flex-shrink:0"></span>`,
          `<span style="color:${escapeHtml(palette.textSecondary)}">${escapeHtml(TEXTOS_COMU.grafic.dones)}</span>`,
          `<strong style="margin-left:auto;font-variant-numeric:tabular-nums;color:${escapeHtml(palette.textPrimary)}">${escapeHtml(formatEnter(d))}</strong>`,
          `<span style="color:${escapeHtml(palette.textSecondary)};font-size:0.88em;min-width:38px;text-align:right">${escapeHtml(pctD)}</span>`,
          `</div>`,
          diffHtml,
          `</div>`,
        ].join('');
      },
    },
    xAxis: {
      type: 'value' as const,
      min: -axisBound,
      max: axisBound,
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: dashedSplitLine(palette),
      axisLabel: {
        color: palette.textSecondary,
        formatter: (val: number) => (val === 0 ? '0' : formatCompacte(Math.abs(val))),
      },
    },
    yAxis: {
      type: 'category' as const,
      axisTick: { show: false },
      axisLine: {
        show: true,
        onZero: true,
        lineStyle: { color: palette.borderSubtle, width: 1.2 },
      },
      axisLabel: {
        color: palette.textSecondary,
        margin: 12,
        formatter: (val: string, idx: number) => {
          const clean = val.replaceAll('{', '(').replaceAll('}', ')');
          return idx === maxCohortIdx ? `{peak|${clean}}` : `{norm|${clean}}`;
        },
        rich: {
          peak: {
            color: palette.textPrimary,
            fontWeight: 700,
            fontSize: Math.round(12 * fontScale),
          },
          norm: {
            color: palette.textSecondary,
            fontWeight: 500,
            fontSize: Math.round(12 * fontScale),
          },
        },
      },
      data: groups,
    },
    series: [
      {
        name: homesLegendName,
        type: 'bar' as const,
        stack: 'piramide',
        barMaxWidth: 20,
        data: homesNeg.map((val, idx) => ({
          value: val,
          label: showDirectLabels
            ? {
                show: true,
                position: 'left' as const,
                distance: 6,
                formatter: () => formatCompacte(Math.abs(val)),
                color: idx === maxCohortIdx ? palette.textPrimary : palette.textSecondary,
                fontWeight: idx === maxCohortIdx ? 700 : 500,
                fontSize: labelFontSize,
                backgroundColor: labelBg,
                padding: [1, 3],
                borderRadius: 3,
              }
            : { show: false },
        })),
        itemStyle: {
          color: homesFill,
          borderRadius: [6, 0, 0, 6],
        },
        emphasis: {
          itemStyle: {
            shadowBlur: 10,
            shadowColor: colorWithAlpha(homesColor, palette.isDark ? 0.42 : 0.28),
          },
        },
        ...barAnimation,
      },
      {
        name: donesLegendName,
        type: 'bar' as const,
        stack: 'piramide',
        barMaxWidth: 20,
        data: donesAbs.map((val, idx) => ({
          value: val,
          label: showDirectLabels
            ? {
                show: true,
                position: 'right' as const,
                distance: 6,
                formatter: () => formatCompacte(val),
                color: idx === maxCohortIdx ? palette.textPrimary : palette.textSecondary,
                fontWeight: idx === maxCohortIdx ? 700 : 500,
                fontSize: labelFontSize,
                backgroundColor: labelBg,
                padding: [1, 3],
                borderRadius: 3,
              }
            : { show: false },
        })),
        itemStyle: {
          color: donesFill,
          borderRadius: [0, 6, 6, 0],
        },
        emphasis: {
          itemStyle: {
            shadowBlur: 10,
            shadowColor: colorWithAlpha(donesColor, palette.isDark ? 0.42 : 0.28),
          },
        },
        ...barAnimation,
      },
      // Marques mirall: silueta del sexe oposat superposada a cada barra (sense interferir al tooltip).
      {
        name: `${TEXTOS_COMU.grafic.dones}_mirall`,
        type: 'scatter' as const,
        silent: true,
        tooltip: { show: false },
        z: 5,
        symbol: 'roundRect',
        symbolSize: [2.6, mirrorMarkHeight],
        itemStyle: {
          color: donesColor,
          opacity: 0.9,
        },
        data: mirrorOnHomesSide,
        animation: true,
        animationDuration: 260,
        animationDelay: mirrorDelay,
        animationEasing: 'cubicOut',
      },
      {
        name: `${TEXTOS_COMU.grafic.homes}_mirall`,
        type: 'scatter' as const,
        silent: true,
        tooltip: { show: false },
        z: 5,
        symbol: 'roundRect',
        symbolSize: [2.6, mirrorMarkHeight],
        itemStyle: {
          color: homesColor,
          opacity: 0.9,
        },
        data: mirrorOnDonesSide,
        animation: true,
        animationDuration: 260,
        animationDelay: mirrorDelay,
        animationEasing: 'cubicOut',
      },
    ],
  };
};
