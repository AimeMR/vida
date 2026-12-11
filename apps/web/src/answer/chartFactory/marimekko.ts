import { formatPercentatge, formatValor } from '@/theme/format';

import {
  baseChartOption,
  baseTooltip,
  type ChartBuilder,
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
    value: [number, number, number, number, number, string, string, number];
  }

  const blocks: BlockItem[] = [];
  let cursorX = 0;

  for (const c1 of cat1List) {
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
        blocks.push({
          value: [cursorX, cursorX + widthPct, cursorY, cursorY + heightPct, c2Idx, c1, c2, val],
        });
      }
      cursorY += heightPct;
    });

    cursorX += widthPct;
  }

  return {
    ...baseChartOption(ctx),
    grid: { top: 24, right: 20, bottom: 28, left: 20, containLabel: true },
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
    series: [
      {
        type: 'custom',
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
          const colorIdx = Number(api.value(4));
          const topLeft = api.coord([x0, y1]);
          const bottomRight = api.coord([x1, y0]);
          const w = Math.max(bottomRight[0] - topLeft[0] - 2, 0);
          const h = Math.max(bottomRight[1] - topLeft[1] - 2, 0);

          return {
            type: 'rect',
            shape: { x: topLeft[0] + 1, y: topLeft[1] + 1, width: w, height: h, r: 4 },
            style: {
              fill: ctx.palette.series[colorIdx % ctx.palette.series.length],
              stroke: ctx.palette.surface,
              lineWidth: 1.5,
            },
          };
        },
        data: blocks,
      },
    ],
  };
};
