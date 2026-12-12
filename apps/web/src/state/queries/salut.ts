import { useQuery } from '@tanstack/react-query';

import { apiClient } from '@/api/client';

// Estat de l'API (Aimé, P1). Es torna a demanar cada 15 s perquè l'indicador de connexió
// canviï sol si l'API cau o torna, i en recuperar el focus de la finestra.

export function useSalut() {
  return useQuery({
    queryKey: ['salut'],
    queryFn: () => apiClient.getSalut(),
    staleTime: 10_000,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
    retry: 0,
  });
}
