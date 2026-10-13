import { useQuery } from '@tanstack/react-query';
import { PlaceDishWithDetails } from '@/types/database';
import { getPlaceDishes } from '../api';

export function usePlaceDishes(id: string | undefined) {
  return useQuery<PlaceDishWithDetails[]>({
    queryKey: ['placeDishes', id],
    queryFn: () => {
      if (!id) return Promise.resolve([]);
      return getPlaceDishes(id);
    },
    enabled: Boolean(id),
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}
