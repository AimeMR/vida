import { useMutation, useQuery } from '@tanstack/react-query';

import { apiClient, apiUrls } from '@/api/client';
import type { NouInforme } from '@/api/types';

// Esquelet P2 (dueño: Gerard — P14 Informe PDF).

export function useCrearInforme() {
  return useMutation({
    mutationFn: (payload: NouInforme) => apiClient.crearInforme(payload),
  });
}

export function useEstatInforme(informeId: string | null) {
  return useQuery({
    queryKey: ['informes', informeId],
    queryFn: () => apiClient.getInforme(informeId!),
    enabled: Boolean(informeId),
    refetchInterval: (query) => (query.state.data?.estat === 'generant' ? 1000 : false),
  });
}

export function getInformeFitxerUrl(informeId: string): string {
  return apiUrls.informeFitxer(informeId);
}
