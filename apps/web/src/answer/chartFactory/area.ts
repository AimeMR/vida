import { buildTemporalSeriesOption } from './linia';
import type { ChartBuilder } from './shared';

export const buildArea: ChartBuilder = (spec, ctx) => buildTemporalSeriesOption(spec, ctx, true);
