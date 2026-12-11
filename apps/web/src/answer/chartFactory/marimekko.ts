import { formatPercentatge, formatValor } from '@/theme/format';

import {
  baseChartOption,
  baseTooltip,
  type ChartBuilder,
  computeStaggerTiming,
  getPrimaryX,
  getPrimaryY,
  toNumber,
} from './shared';

// Marimekko: amplada proporcional al total de cat1, altura a la proporció de cat2 dins cat1.
export const buildMarimekko: ChartBuilder = (spec, ctx) => {
  const xCamp = getPrimaryX(spec);
  const serieCamp = spec.codificacio.serie;
  const yCamp = getPrimaryY(spec);
  const files = spec.dades.files;

  const cat1List = Array.from(
    new Set(files.map((r) => String(xCamp ? (r[xCamp.camp] ?? '—') : '—'))),
  );
  const cat2List = Array.from(
    new Set(files.map((r) => String(serieCamp ? (r[serieCamp.camp] ?? '—') : 'Total'))),
  );

  const colTotals = new Map<string, number>();
  for (const c1 of cat1List) {
    const sum = files
      .filter((r) => String(xCamp ? (r[xCamp.camp] ?? '—') : '—') === c1)
      .reduce((acc, r) => acc + Math.max(0, yCamp ? toNumber(r[yCamp.camp]) : 0), 0);
    colTotals.set(c1, sum);
  }
  const grandTotal = Array.from(colTotals.values()).reduce((a, b) => a + b, 0) || 1;

  interface BlockItem {
    value: [number, number, number, number, number, string, string, number, number];
  }

  const blocksByCat2 = new Map<string, BlockItem[]>();
  for (const c2 of cat2List) {
    blocksByCat2.set(c2, []);
  }

  let cursorX = 0;

  cat1List.forEach((c1, colIdx) => {
    const colSum = colTotals.get(c1) ?? 0;
    const widthPct = (colSum / grandTotal) * 100;
    let cursorY = 0;

    cat2List.forEach((c2, c2Idx) => {
      const val = files
        .filter(
          (r) =>
            String(xCamp ? (r[xCamp.camp] ?? '—') : '—') === c1 &&
            String(serieCamp ? (r[serieCamp.camp] ?? '—') : 'Total') === c2,
        )
        .reduce((acc, r) => acc + Math.max(0, yCamp ? toNumber(r[yCamp.camp]) : 0), 0);

      const heightPct = colSum > 0 ? (val / colSum) * 100 : 0;
      if (heightPct > 0) {
        blocksByCat2.get(c2)?.push({
          value: [
            cursorX,
            cursorX + widthPct,
            cursorY,
            cursorY + heightPct,
            c2Idx,
            c1,
            c2,
            val,
            colIdx,
          ],
        });
      }
      cursorY += heightPct;
    });

    cursorX += widthPct;
  });

  const timing = computeStaggerTiming(cat1List.length);
  const labelDelayOffset = Math.round(timing.duration * 0.35);
  const labelDuration = Math.max(120, timing.duration - labelDelayOffset);

  return {
    ...baseChartOption(ctx),
    animation: true,
    legend: {
      top: 0,
      textStyle: { color: ctx.palette.textSecondary },
    },
    grid: { top: 54, right: 20, bottom: 28, left: 20, containLabel: true },
    tooltip: {
      ...baseTooltip(ctx),
      trigger: 'item',
      formatter: (params: { value: BlockItem['value'] }) => {
        const [x0, x1, y0, y1, , c1, c2, rawVal] = params.value;
        return `<strong>${c1} · ${c2}</strong><br/>${formatValor(rawVal, yCamp)} (${formatPercentatge(y1 - y0)} del grup · ${formatPercentatge(x1 - x0)} del total)`;
      },
    },
    xAxis: {
      type: 'value',
      min: 0,
      max: 100,
      axisLabel: { color: ctx.palette.textSecondary, formatter: '{value} %' },
      splitLine: { lineStyle: { color: ctx.palette.borderGrid } },
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: 100,
      axisLabel: { color: ctx.palette.textSecondary, formatter: '{value} %' },
      splitLine: { lineStyle: { color: ctx.palette.borderGrid } },
    },
    series: cat2List.map((c2, c2Idx) => {
      const fill = ctx.palette.series[c2Idx % ctx.palette.series.length];
      return {
        name: c2,
        type: 'custom',
        animation: true,
        animationDuration: timing.duration,
        animationEasing: 'cubicOut',
        animationDurationUpdate: 300,
        animationEasingUpdate: 'cubicOut',
        itemStyle: { color: fill },
        renderItem: (
          _params: unknown,
          api: {
            value: (idx: number) => number | string;
            coord: (val: [number, number]) => [number, number];
          },
        ) => {
          const x0 = Number(api.value(0));
          const x1 = Number(api.value(1));
          const y0 = Number(api.value(2));
          const y1 = Number(api.value(3));
          const colLabel = String(api.value(5));
          const colIdx = Number(api.value(8));
          const topLeft = api.coord([x0, y1]);
          const bottomRight = api.coord([x1, y0]);
          const baselineY = api.coord([x0, 0])[1];
          const w = Math.max(bottomRight[0] - topLeft[0] - 2, 0);
          const h = Math.max(bottomRight[1] - topLeft[1] - 2, 0);
          const centerX = topLeft[0] + 1 + w / 2;

          // Tots els blocs d'una mateixa columna pugen junts des de la base (0 %) columna a columna.
          const colDelay = timing.delayFor(colIdx);
          const blockEnterAnimation = {
            duration: timing.duration,
            delay: colDelay,
            easing: 'cubicOut',
          };
          const labelEnterAnimation = {
            duration: labelDuration,
            delay: colDelay + labelDelayOffset,
            easing: 'cubicOut',
          };

          const children: Array<Record<string, unknown>> = [
            {
              type: 'rect',
              shape: {
                x: topLeft[0] + 1,
                y: topLeft[1] + 1,
                width: w,
                height: h,
                r: 4,
                enterFrom: { y: baselineY, height: 0 },
              },
              style: {
                fill,
                opacity: 1,
                stroke: ctx.palette.surface,
                lineWidth: 1.5,
                enterFrom: { opacity: 0 },
              },
              enterAnimation: blockEnterAnimation,
            },
          ];

          if (w >= 42 && h >= 20) {
            children.push({
              type: 'text',
              style: {
                text: `${Math.round(y1 - y0)} %`,
                x: centerX,
                y: topLeft[1] + 1 + h / 2,
                textAlign: 'center',
                textVerticalAlign: 'middle',
                fill: ctx.palette.textPrimary,
                opacity: 1,
                fontSize: Math.round(11 * ctx.fontScale),
                fontWeight: 600,
                enterFrom: { opacity: 0 },
              },
              enterAnimation: labelEnterAnimation,
            });
          }

          if (y1 >= 99.5 && w >= 40) {
            children.push({
              type: 'text',
              style: {
                text: colLabel,
                x: centerX,
                y: topLeft[1] - 8,
                textAlign: 'center',
                textVerticalAlign: 'bottom',
                fill: ctx.palette.textSecondary,
                opacity: 1,
                fontSize: Math.round(11 * ctx.fontScale),
                fontWeight: 700,
                enterFrom: { opacity: 0 },
              },
              enterAnimation: labelEnterAnimation,
            });
          }

          return {
            type: 'group',
            children,
          };
        },
        data: blocksByCat2.get(c2) ?? [],
      };
    }),
  };
};
