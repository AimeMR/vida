import { useQuery } from '@tanstack/react-query';

import { apiClient } from '@/api/client';

// Esquelet P2 (propietari: Aimé — P3 Catàleg de fonts).

export function useFonts() {
  return useQuery({
    queryKey: ['fonts'],
    queryFn: () => apiClient.llistarFonts(),
    staleTime: 60_000,
  });
}
