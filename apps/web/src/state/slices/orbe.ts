import type { StateCreator } from 'zustand';

import type { EventEstat } from '@/api/types';

import {
  ERROR_RESET_MS,
  type EstatOrbe,
  estatDesdeFaseConsulta,
  transicioOrbe,
} from '../orbMachine';
import type { VidaStore } from '../store';

export interface OrbeSlice {
  estatOrbe: EstatOrbe;
  estatPreviToc: EstatOrbe;
  missatgeEstat: string | null;
  errorOrbe: string | null;
  tocarOrbe: () => void;
  alliberarOrbe: () => void;
  setEstatOrbe: (desti: EstatOrbe, missatge?: string | null) => void;
  onEstat: (event: EventEstat) => void;
  onErrorOrbe: (missatge: string) => void;
  netejarErrorOrbe: () => void;
}

let errorTimeout: ReturnType<typeof setTimeout> | null = null;

function clearErrorTimer(): void {
  if (errorTimeout) {
    clearTimeout(errorTimeout);
    errorTimeout = null;
  }
}

export const createOrbeSlice: StateCreator<VidaStore, [], [], OrbeSlice> = (set, get) => ({
  estatOrbe: 'repos',
  estatPreviToc: 'repos',
  missatgeEstat: null,
  errorOrbe: null,

  tocarOrbe: () => {
    clearErrorTimer();
    const actual = get().estatOrbe;
    const previ = actual === 'error' || actual === 'pressionat_deformat' ? 'repos' : actual;
    set({
      estatPreviToc: previ,
      estatOrbe: transicioOrbe(actual, 'pressionat_deformat'),
      errorOrbe: null,
    });
  },

  alliberarOrbe: () => {
    const { estatOrbe, estatPreviToc } = get();
    if (estatOrbe !== 'pressionat_deformat') return;
    set({
      estatOrbe: transicioOrbe(estatOrbe, estatPreviToc),
    });
  },

  setEstatOrbe: (desti, missatge) => {
    if (desti !== 'error') {
      clearErrorTimer();
    }
    set((state) => ({
      estatOrbe: transicioOrbe(state.estatOrbe, desti),
      missatgeEstat: missatge !== undefined ? missatge : state.missatgeEstat,
      errorOrbe: desti === 'error' ? state.errorOrbe : null,
    }));
  },

  onEstat: (event) => {
    const desti = estatDesdeFaseConsulta(event.estat);
    set((state) => ({
      estatOrbe: transicioOrbe(state.estatOrbe, desti),
      missatgeEstat: event.missatge ?? null,
    }));
  },

  onErrorOrbe: (missatge) => {
    clearErrorTimer();
    set((state) => ({
      estatOrbe: transicioOrbe(state.estatOrbe, 'error'),
      errorOrbe: missatge,
      missatgeEstat: null,
    }));

    errorTimeout = setTimeout(() => {
      if (get().estatOrbe === 'error') {
        set({
          estatOrbe: 'repos',
          errorOrbe: null,
        });
      }
      errorTimeout = null;
    }, ERROR_RESET_MS);
  },

  netejarErrorOrbe: () => {
    clearErrorTimer();
    set({
      estatOrbe: 'repos',
      errorOrbe: null,
    });
  },
});
