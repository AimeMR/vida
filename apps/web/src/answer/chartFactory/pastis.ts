import { formatCompacte, formatPercentatge } from '@/theme/format';
import { TEXTOS_COMU } from '@/theme/textos/comu';

import {
  baseChartOption,
  baseTooltip,
  type ChartBuilder,
  colorWithAlpha,
  formatTooltipValue,
  getPrimaryX,
  getPrimaryY,
  renderRichTooltipCard,
  sortRowsByOption,
  toNumber,
} from './shared';

export const buildPastis: ChartBuilder = (spec, ctx) => {
  const xCamp = getPrimaryX(spec);
  const yCamp = getPrimaryY(spec);
  const rows = sortRowsByOption(spec.dades.files, yCamp?.camp, spec.opcions?.ordre ?? 'desc');
  const { palette, fontScale } = ctx;

  const rawItems = rows.map((row) => ({
    name: String(xCamp ? (row[xCamp.camp] ?? '—') : '—'),
    value: Math.max(0, yCamp ? toNumber(row[yCamp.camp]) : 0),
  }));

  const total = rawItems.reduce((acc, item) => acc + item.value, 0);
  const totalCount = rawItems.length;
  const showBottomLegend = totalCount > 6;
  const centerY = showBottomLegend ? '45%' : '50%';

  // Rànquing per valor (1 = major) per destacar el pètal líder i enriquir el tooltip.
  const rankByIdx = new Array<number>(totalCount).fill(1);
  rawItems
    .map((item, idx) => ({ value: item.value, idx }))
    .sort((a, b) => b.value - a.value)
    .forEach((entry, rIdx) => {
      rankByIdx[entry.idx] = rIdx + 1;
    });

  const data = rawItems.map((item, idx) => {
    const color = palette.series[idx % palette.series.length] ?? '#5ac496';
    const isLeader = rankByIdx[idx] === 1 && totalCount >= 2;
    return {
      name: item.name,
      value: item.value,
      itemStyle: {
        color,
        borderRadius: 8,
        borderColor: palette.surface,
        borderWidth: 2,
        shadowBlur: isLeader ? 12 : 0,
        shadowColor: isLeader ? colorWithAlpha(color, palette.isDark ? 0.42 : 0.25) : 'transparent',
      },
    };
  });

  const centerTotalText =
    yCamp?.tipus === 'percentatge' ? formatPercentatge(total) : formatCompacte(total);
  const labelFontSize = Math.round(12 * fontScale);

  return {
    ...baseChartOption(ctx),
    animation: true,
    title:
      total > 0
        ? {
            left: 'center',
            top: showBottomLegend ? '39%' : 'middle',
            itemGap: 2,
            text: centerTotalText,
            subtext: TEXTOS_COMU.grafic.total,
            textStyle: {
              color: palette.textPrimary,
              fontSize: Math.round(18 * fontScale),
              fontWeight: 800,
              fontFamily: 'Nunito, ui-sans-serif, system-ui, sans-serif',
            },
            subtextStyle: {
              color: palette.textSecondary,
              fontSize: Math.round(11.5 * fontScale),
              fontWeight: 600,
              fontFamily: 'Nunito, ui-sans-serif, system-ui, sans-serif',
            },
          }
        : undefined,
    legend: showBottomLegend
      ? {
          bottom: 0,
          type: 'scroll',
          icon: 'circle',
          itemWidth: 8,
          itemHeight: 8,
          itemGap: 14,
          textStyle: { color: palette.textSecondary, fontSize: labelFontSize },
        }
      : undefined,
    tooltip: {
      ...baseTooltip(ctx),
      trigger: 'item',
      formatter: (params: unknown) => {
        const p = params as { dataIndex?: number; name?: string; value?: number; color?: string };
        const idx = p.dataIndex ?? -1;
        if (idx < 0 || idx >= totalCount) return '';
        const item = rawItems[idx]!;
        const pct = total > 0 ? (item.value / total) * 100 : 0;
        const rank = rankByIdx[idx] ?? 1;
        const col = palette.series[idx % palette.series.length] ?? '#5ac496';

        return renderRichTooltipCard({
          color: col,
          title: item.name,
          valueText: formatTooltipValue(item.value, yCamp),
          subtitle: `${formatPercentatge(pct)} · ${TEXTOS_COMU.grafic.posicio(rank, totalCount)}`,
          palette,
        });
      },
    },
    series: [
      {
        name: yCamp?.etiqueta ?? '',
        type: 'pie' as const,
        roseType: 'radius' as const,
        radius: ['32%', '74%'],
        center: ['50%', centerY],
        padAngle: 2,
        avoidLabelOverlap: true,
        minShowLabelAngle: 5,
        itemStyle: {
          borderRadius: 8,
          borderColor: palette.surface,
          borderWidth: 2,
        },
        label: {
          show: true,
          color: palette.textPrimary,
          formatter: (params: { name: string; percent: number; dataIndex: number }) => {
            const isLeader = rankByIdx[params.dataIndex] === 1 && totalCount >= 2;
            const cleanName = params.name.replaceAll('{', '(').replaceAll('}', ')');
            const pct = formatPercentatge(params.percent);
            return isLeader
              ? `{lead|${cleanName}} {pct|(${pct})}`
              : `{name|${cleanName}} {pct|(${pct})}`;
          },
          rich: {
            lead: {
              color: palette.textPrimary,
              fontWeight: 700,
              fontSize: labelFontSize,
            },
            name: {
              color: palette.textPrimary,
              fontWeight: 500,
              fontSize: labelFontSize,
            },
            pct: {
              color: palette.textSecondary,
              fontWeight: 700,
              fontSize: labelFontSize,
            },
          },
        },
        labelLine: {
          smooth: 0.25,
          length: 12,
          length2: 14,
          lineStyle: {
            color: palette.borderSubtle,
            width: 1.2,
          },
        },
        labelLayout: {
          hideOverlap: true,
        },
        emphasis: {
          focus: 'self' as const,
          scale: true,
          scaleSize: 7,
          itemStyle: {
            shadowBlur: 16,
            shadowColor: palette.isDark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(31, 29, 26, 0.16)',
          },
        },
        blur: {
          itemStyle: {
            opacity: 0.3,
          },
          label: {
            opacity: 0.35,
          },
          labelLine: {
            lineStyle: {
              opacity: 0.25,
            },
          },
        },
        animationType: 'scale' as const,
        animationEasing: 'cubicOut',
        animationDuration: 680,
        animationDelay: (idx: number) => idx * 75,
        animationDurationUpdate: 320,
        animationEasingUpdate: 'cubicOut',
        data,
      },
    ],
  };
};
