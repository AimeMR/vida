import type { Camp, Valor } from '@/api/types';

const integerFormatter = new Intl.NumberFormat('ca-ES', {
  maximumFractionDigits: 0,
});

const decimalFormatter = new Intl.NumberFormat('ca-ES', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const compactFormatter = new Intl.NumberFormat('ca-ES', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

const dateFormatter = new Intl.DateTimeFormat('ca-ES', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const dateTimeFormatter = new Intl.DateTimeFormat('ca-ES', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatEnter(value: number): string {
  return integerFormatter.format(value);
}

export function formatDecimal(value: number): string {
  return decimalFormatter.format(value);
}

export function formatCompacte(value: number): string {
  return compactFormatter.format(value);
}

export function formatPercentatge(value: number): string {
  return `${decimalFormatter.format(value)} %`;
}

export function formatData(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return dateFormatter.format(parsed);
}

export function formatDataHora(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return dateTimeFormatter.format(parsed);
}

export function formatValor(valor: Valor, camp?: Camp | null): string {
  if (valor === null || valor === undefined) return '—';
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';

  if (typeof valor === 'number') {
    if (camp?.tipus === 'any') return String(valor);
    if (camp?.tipus === 'percentatge') return formatPercentatge(valor);
    const formatted = camp?.tipus === 'enter' ? formatEnter(valor) : formatDecimal(valor);
    if (camp?.unitat && camp.unitat !== '%') {
      return `${formatted} ${camp.unitat}`;
    }
    return formatted;
  }

  if (camp?.tipus === 'data') {
    return formatData(valor);
  }

  return String(valor);
}

export interface PaletteTokens {
  isDark: boolean;
  surface: string;
  canvas: string;
  textPrimary: string;
  textSecondary: string;
  borderSubtle: string;
  borderGrid: string;
  accentPrimary: string;
  amberSeries: string;
  errorSoft: string;
  series: readonly string[];
  choropleth: readonly string[];
}

const FALLBACK_PALETTE: PaletteTokens = {
  isDark: false,
  surface: '#ffffff',
  canvas: '#fffdf7',
  textPrimary: '#1f1d1a',
  textSecondary: '#7d776c',
  borderSubtle: '#ece5d5',
  borderGrid: '#ece5d5',
  accentPrimary: '#fde068',
  amberSeries: '#eab308',
  errorSoft: '#e0574c',
  series: ['#5ac496', '#6eaeeb', '#f29b72', '#eab308', '#84dfba', '#ffc87a'],
  choropleth: ['#fffde6', '#ffe89e', '#fde068', '#f29b72', '#5ac496'],
};

export function readPaletteTokens(): PaletteTokens {
  if (typeof window === 'undefined') return FALLBACK_PALETTE;
  const styles = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

  return {
    isDark,
    surface: read('--bg-surface', FALLBACK_PALETTE.surface),
    canvas: read('--bg-canvas', FALLBACK_PALETTE.canvas),
    textPrimary: read('--text-primary', FALLBACK_PALETTE.textPrimary),
    textSecondary: read('--text-secondary', FALLBACK_PALETTE.textSecondary),
    borderSubtle: read('--border-subtle', FALLBACK_PALETTE.borderSubtle),
    borderGrid: read('--border-grid', FALLBACK_PALETTE.borderGrid),
    accentPrimary: read('--accent-primary', FALLBACK_PALETTE.accentPrimary),
    amberSeries: read('--amber-series', FALLBACK_PALETTE.amberSeries),
    errorSoft: read('--error-soft', FALLBACK_PALETTE.errorSoft),
    series: [
      read('--mint-series', '#5ac496'),
      read('--sky-series', '#6eaeeb'),
      read('--peach-series', '#f29b72'),
      read('--amber-series', '#eab308'),
      read('--mint-ring', '#84dfba'),
      read('--orb-shadow', '#ffc87a'),
    ],
    choropleth: [
      read('--orb-highlight', '#fffde6'),
      read('--amber-bg', '#ffe89e'),
      read('--accent-primary', '#fde068'),
      read('--peach-series', '#f29b72'),
      read('--mint-series', '#5ac496'),
    ],
  };
}
