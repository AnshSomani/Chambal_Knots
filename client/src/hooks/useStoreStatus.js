import { useQuery } from '@tanstack/react-query';
import { catalogApi } from '../api/services.js';

export function useStoreStatus() {
  return useQuery({
    queryKey: ['store', 'status'],
    queryFn: catalogApi.getStoreStatus,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });
}
