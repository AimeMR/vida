import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient, apiUrls } from '@/api/client';
import type { Conversa } from '@/api/types';

// P12/P13 Historial i Exportació (TanStack Query + precàrrega de detalls per als icones).

export const CONVERSES_QUERY_KEY = ['converses'] as const;
export const CONVERSA_DETALL_QUERY_PREFIX = ['conversa-detall'] as const;

export const conversaDetallQueryKey = (conversaId: string) =>
  [...CONVERSA_DETALL_QUERY_PREFIX, conversaId] as const;

export function useConverses(cerca = '') {
  return useQuery({
    queryKey: [...CONVERSES_QUERY_KEY, cerca],
    queryFn: () => apiClient.llistarConverses(cerca || undefined),
    staleTime: 15_000,
  });
}

/**
 * Precàrrega en segon pla el detall (`GET /converses/{id}`) de les converses visibles
 * a l'historial per conèixer els tipus de gràfic sense tocar el contracte i fer que
 * obrir una conversa o la seva pestanya «Gràfics» sigui instantani.
 */
export function useDetallsConverses(conversaIds: readonly string[]): Record<string, Conversa> {
  return useQueries({
    queries: conversaIds.map((conversaId) => ({
      queryKey: conversaDetallQueryKey(conversaId),
      queryFn: () => apiClient.getConversa(conversaId),
      staleTime: 5 * 60_000,
      retry: 1,
    })),
    combine: (results) => {
      const mapa: Record<string, Conversa> = {};
      for (let i = 0; i < conversaIds.length; i += 1) {
        const id = conversaIds[i];
        const data = results[i]?.data;
        if (id && data) {
          mapa[id] = data;
        }
      }
      return mapa;
    },
  });
}

export function useObrirConversa() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (conversaId: string) =>
      queryClient.fetchQuery({
        queryKey: conversaDetallQueryKey(conversaId),
        queryFn: () => apiClient.getConversa(conversaId),
        staleTime: 60_000,
      }),
  });
}

export function useEsborrarConversa() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (conversaId: string) => apiClient.esborrarConversa(conversaId),
    onSuccess: (_data, conversaId) => {
      queryClient.removeQueries({ queryKey: conversaDetallQueryKey(conversaId) });
      void queryClient.invalidateQueries({ queryKey: CONVERSES_QUERY_KEY });
    },
  });
}

export function useEsborrarTotesConverses() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.esborrarTotesConverses(),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: CONVERSA_DETALL_QUERY_PREFIX });
      void queryClient.invalidateQueries({ queryKey: CONVERSES_QUERY_KEY });
    },
  });
}

export function useConsultesBloquejades(enabled = false) {
  return useQuery({
    queryKey: ['seguretat', 'bloquejades'],
    queryFn: () => apiClient.llistarBloquejades(),
    enabled,
  });
}

/** L'Excel de tota la conversa és un extra (A14): fins que el backend el tingui, s'amaga. */
export const EXCEL_CONVERSA_DISPONIBLE = false;

export const exportUrls = {
  consulta: apiUrls.exportConsulta,
  conversa: apiUrls.exportConversa,
  dadesCsv: apiUrls.dadesCsv,
  powerBiPbids: apiUrls.powerBiPbids,
};
