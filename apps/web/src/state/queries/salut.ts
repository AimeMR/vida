import { useQuery } from '@tanstack/react-query';

import { apiClient } from '@/api/client';

// Esquelet P2 (dueño: Aimé — P1 Salut).

export function useSalut() {
  return useQuery({
    queryKey: ['salut'],
    queryFn: () => apiClient.getSalut(),
    staleTime: 30_000,
    retry: 0,
  });
}
