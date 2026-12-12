import { useQuery } from '@tanstack/react-query';

import { apiClient } from '@/api/client';

// Esquelet P2 (propietari: Enric — P9 Frases pont).

export function useFrasesPont() {
  return useQuery({
    queryKey: ['audio', 'pont'],
    queryFn: () => apiClient.llistarFrasesPont(),
    staleTime: 5 * 60_000,
  });
}
