import { useQuery } from '@tanstack/react-query';
import { GetPlaceDetailsResult } from '@/types/database';
import { useSession } from '@/features/auth';
import { getPlaceDetails } from '../api';

export function usePlaceDetails(id: string | undefined) {
  const { user } = useSession();
  const userId = user?.id;

  return useQuery<GetPlaceDetailsResult | null>({
    queryKey: ['placeDetails', id, userId ?? 'anon'],
    queryFn: () => {
      if (!id) return Promise.resolve(null);
      return getPlaceDetails(id);
    },
    enabled: Boolean(id),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}
