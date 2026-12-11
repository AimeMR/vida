import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

import type { ChartSpec, Taula } from '@/api/types';
import { useVida } from '@/state/store';
import { readPaletteTokens } from '@/theme/format';

import { buildEChartsOption, RENDERER_BY_TIPUS } from './chartFactory';
import { echarts } from './chartFactory/shared';
import { DataTable } from './DataTable';
import { KpiView } from './KpiView';
import { MapaCatalunya } from './map/MapaCatalunya';

export interface VizExportHandle {
  exportImage: (format: 'png' | 'svg') => void;
  canExportImage: () => boolean;
}

export interface VizRendererProps {
  consultaId: string;
  spec: ChartSpec;
  height?: number;
}

export const VizRenderer = forwardRef<VizExportHandle, VizRendererProps>(function VizRenderer(
  { consultaId, spec, height = 320 },
  ref,
) {
  const midaFont = useVida((s) => s.midaFont);
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartInstanceRef = useRef<echarts.ECharts | null>(null);

  const rendererKind = RENDERER_BY_TIPUS[spec.tipus];

  useImperativeHandle(
    ref,
    () => ({
      canExportImage: () => rendererKind === 'echarts',
      exportImage: (format) => {
        const instance = chartInstanceRef.current;
        if (!instance) return;
        const dataUrl = instance.getDataURL({
          type: format,
          pixelRatio: 2,
          backgroundColor: readPaletteTokens().surface,
        });
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = `vida-${spec.tipus}-${consultaId}.${format}`;
        link.click();
      },
    }),
    [consultaId, rendererKind, spec.tipus],
  );

  useEffect(() => {
    if (rendererKind !== 'echarts') return;
    const container = chartContainerRef.current;
    if (!container) return;

    const palette = readPaletteTokens();
    const fontScale = midaFont === 'large' ? 1.15 : 1;
    const option = buildEChartsOption(spec, { palette, fontScale });
    if (!option) return;

    const chart = echarts.init(container, undefined, { renderer: 'canvas' });
    chartInstanceRef.current = chart;
    chart.setOption(option, true);

    const observer = new ResizeObserver(() => {
      chart.resize();
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      chart.dispose();
      chartInstanceRef.current = null;
    };
  }, [midaFont, rendererKind, spec]);

  if (rendererKind === 'kpi') {
    return <KpiView spec={spec} />;
  }

  if (rendererKind === 'mapa') {
    return <MapaCatalunya consultaId={consultaId} spec={spec} />;
  }

  if (rendererKind === 'taula') {
    const asTaula: Taula = {
      columnes: spec.dades.columnes,
      files: spec.dades.files,
      files_totals: spec.dades.files.length,
      truncada: false,
    };
    return <DataTable consultaId={consultaId} taula={asTaula} />;
  }

  return <div ref={chartContainerRef} style={{ height, width: '100%' }} className="w-full" />;
});
