import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient, apiUrls } from '@/api/client';

// Esquelet P2 (dueño: Aimé — P12/P13 Historial i Exportació).

export const CONVERSES_QUERY_KEY = ['converses'] as const;

export function useConverses(cerca = '') {
  return useQuery({
    queryKey: [...CONVERSES_QUERY_KEY, cerca],
    queryFn: () => apiClient.llistarConverses(cerca || undefined),
    staleTime: 15_000,
  });
}

export function useObrirConversa() {
  return useMutation({
    mutationFn: (conversaId: string) => apiClient.getConversa(conversaId),
  });
}

export function useEsborrarConversa() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (conversaId: string) => apiClient.esborrarConversa(conversaId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CONVERSES_QUERY_KEY });
    },
  });
}

export function useEsborrarTotesConverses() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.esborrarTotesConverses(),
    onSuccess: () => {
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
