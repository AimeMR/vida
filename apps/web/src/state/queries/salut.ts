import { useQuery } from '@tanstack/react-query';

import { apiClient } from '@/api/client';

// Estado de la API (Aimé, P1). Se vuelve a pedir cada 15 s para que el indicador de conexión
// cambie solo si la API se cae o vuelve, y al recuperar el foco de la ventana.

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
