import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

import type { ChartSpec, Taula } from '@/api/types';
import { useVida } from '@/state/store';
import { readPaletteTokens } from '@/theme/format';

import { buildEChartsOption, RENDERER_BY_TIPUS } from './chartFactory';
import { buildAreaAnimationPlan } from './chartFactory/area';
import { ambReferencia } from './chartFactory/barres';
import { echarts, type ReferenciaGrafic } from './chartFactory/shared';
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
  /** Modo comprobador (A30): el valor afirmado como línea en barras y KPI. */
  referencia?: ReferenciaGrafic | null;
}

export const VizRenderer = forwardRef<VizExportHandle, VizRendererProps>(function VizRenderer(
  { consultaId, spec, height = 320, referencia = null },
  ref,
) {
  const midaFont = useVida((s) => s.midaFont);
  const tema = useVida((s) => s.tema);
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartInstanceRef = useRef<echarts.ECharts | null>(null);

  const rendererKind = RENDERER_BY_TIPUS[spec.tipus];

  useImperativeHandle(
    ref,
    () => ({
      canExportImage: () => rendererKind === 'echarts',
      exportImage: (format) => {
        const instance = chartInstanceRef.current;
        if (!instance || instance.isDisposed()) return;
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
    const ctx = { palette, fontScale };

    let chart: echarts.ECharts | null = null;
    let disposed = false;
    let started = false;
    let entryAnimating = false;
    let pendingResize = false;
    let lastWidth = 0;
    let lastHeight = 0;

    const timeoutIds = new Set<ReturnType<typeof setTimeout>>();
    const rafIds = new Set<number>();

    const scheduleTimeout = (fn: () => void, ms: number): ReturnType<typeof setTimeout> => {
      const id = setTimeout(() => {
        timeoutIds.delete(id);
        if (disposed || (chart && chart.isDisposed())) return;
        fn();
      }, ms);
      timeoutIds.add(id);
      return id;
    };

    const cancelScheduledTimeout = (id: ReturnType<typeof setTimeout> | null) => {
      if (id === null) return;
      clearTimeout(id);
      timeoutIds.delete(id);
    };

    const scheduleRaf = (fn: () => void): number => {
      const id = requestAnimationFrame(() => {
        rafIds.delete(id);
        if (disposed || (chart && chart.isDisposed())) return;
        fn();
      });
      rafIds.add(id);
      return id;
    };

    const flushPendingResize = () => {
      if (!pendingResize || disposed || !chart || chart.isDisposed()) return;
      pendingResize = false;
      const nextWidth = container.clientWidth;
      const nextHeight = container.clientHeight;
      if (
        nextWidth > 0 &&
        nextHeight > 0 &&
        (nextWidth !== lastWidth || nextHeight !== lastHeight)
      ) {
        lastWidth = nextWidth;
        lastHeight = nextHeight;
        chart.resize();
      }
    };

    const finishEntryAnimation = () => {
      if (!entryAnimating) return;
      entryAnimating = false;
      if (chart && !chart.isDisposed()) {
        chart.off('finished', finishEntryAnimation);
      }
      flushPendingResize();
    };

    const startChart = () => {
      if (started || disposed) return;
      const currentWidth = container.clientWidth;
      const currentHeight = container.clientHeight;
      if (currentWidth <= 0 || currentHeight <= 0) return;

      started = true;
      lastWidth = currentWidth;
      lastHeight = currentHeight;

      const instance = echarts.init(container, undefined, { renderer: 'canvas' });
      chart = instance;
      chartInstanceRef.current = instance;
      entryAnimating = true;

      if (spec.tipus === 'area') {
        const plan = buildAreaAnimationPlan(spec, ctx);

        if (plan.steps.length === 0) {
          instance.setOption(plan.finalLockInOption, true);
          finishEntryAnimation();
          return;
        }

        const runStep = (stepIdx: number) => {
          const step = plan.steps[stepIdx];
          if (!step) {
            // Intercanvi net a les sèries apilades natives sense reanimar ni alterar l'escala Y.
            instance.setOption(plan.finalLockInOption, true);
            scheduleRaf(() => {
              instance.setOption(plan.interactiveResumeOption);
              finishEntryAnimation();
            });
            return;
          }

          if (stepIdx === 0) {
            instance.setOption(plan.initialOption, true);
          } else {
            instance.setOption(step.lineOption, { replaceMerge: ['series'] });
          }

          scheduleTimeout(() => {
            // Frame B0: crea el polígon d'àrea col·lapsat (gruix 0) enganxat a la corba superior.
            instance.setOption(step.areaStartOption, { replaceMerge: ['series'] });

            // Frame B1: desplega l'àrea cap avall fins a l'eix o la sèrie inferior apilada.
            scheduleRaf(() => {
              instance.setOption(step.areaDropOption, { replaceMerge: ['series'] });
              scheduleTimeout(() => {
                runStep(stepIdx + 1);
              }, step.areaDurationMs);
            });
          }, step.lineDurationMs);
        };

        runStep(0);
      } else {
        const base = buildEChartsOption(spec, ctx);
        const option =
          base && referencia && spec.tipus === 'barres'
            ? ambReferencia(
                base,
                referencia,
                spec.opcions?.orientacio === 'horitzontal',
                palette.textPrimary,
              )
            : base;
        if (option) {
          instance.on('finished', finishEntryAnimation);
          instance.setOption(option, true);
          // Tallafoc perquè qualsevol resize diferit s'apliqui quan acabi l'animació.
          scheduleTimeout(finishEntryAnimation, 1600);
        } else {
          finishEntryAnimation();
        }
      }
    };

    let settleTimer: ReturnType<typeof setTimeout> | null = null;
    let maxWaitTimer: ReturnType<typeof setTimeout> | null = null;

    const observer = new ResizeObserver(() => {
      if (disposed) return;
      const nextWidth = container.clientWidth;
      const nextHeight = container.clientHeight;
      if (nextWidth <= 0 || nextHeight <= 0) return;

      if (!started) {
        // Contenidor muntat a amplada 0 (p. ex. panell lateral obrint-se): esperem que s'estabilitzi.
        cancelScheduledTimeout(settleTimer);
        settleTimer = scheduleTimeout(() => {
          settleTimer = null;
          cancelScheduledTimeout(maxWaitTimer);
          maxWaitTimer = null;
          startChart();
        }, 90);
        return;
      }

      if (!chart || chart.isDisposed()) return;

      // Ignora la notificació inicial obligatòria del ResizeObserver sense canvi real de mida
      // (a ECharts 5.6, chart.resize() força duration: 0 i cancel·laria l'animació d'entrada).
      if (nextWidth === lastWidth && nextHeight === lastHeight) {
        return;
      }

      if (entryAnimating) {
        // Diferim canvis menors (p. ex. aparició/desaparició de scrollbar) fins acabar l'entrada.
        pendingResize = true;
        return;
      }

      lastWidth = nextWidth;
      lastHeight = nextHeight;
      chart.resize();
    });
    observer.observe(container);

    if (container.clientWidth > 0 && container.clientHeight > 0) {
      startChart();
    } else {
      maxWaitTimer = scheduleTimeout(() => {
        maxWaitTimer = null;
        cancelScheduledTimeout(settleTimer);
        settleTimer = null;
        startChart();
      }, 380);
    }

    return () => {
      disposed = true;
      for (const id of timeoutIds) {
        clearTimeout(id);
      }
      timeoutIds.clear();
      for (const id of rafIds) {
        cancelAnimationFrame(id);
      }
      rafIds.clear();
      observer.disconnect();
      if (chart && !chart.isDisposed()) {
        chart.dispose();
      }
      chart = null;
      chartInstanceRef.current = null;
    };
  }, [midaFont, referencia, rendererKind, spec, tema]);

  if (rendererKind === 'kpi') {
    return <KpiView spec={spec} referencia={referencia} />;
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
