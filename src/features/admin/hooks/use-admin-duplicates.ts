import { useQuery } from '@tanstack/react-query';
import { FindSimilarPlacesResult } from '@/types/database';
import { useSession } from '@/features/auth';
import { findSimilarPlaces } from '../api';

/**
 * Hook to find similar approved places within 150m for duplicate verification.
 */
export function useAdminPlaceDuplicates(
  name?: string | null,
  lat?: number | null,
  lng?: number | null
) {
  const { user } = useSession();
  const userId = user?.id;

  const enabled = Boolean(userId && name && lat != null && lng != null);

  return useQuery<FindSimilarPlacesResult[]>({
    queryKey: ['admin-place-duplicates', userId, name, lat, lng],
    queryFn: () => {
      if (!name || lat == null || lng == null) {
        return Promise.resolve([]);
      }
      return findSimilarPlaces({
        name,
        lat,
        lng,
        radiusM: 150,
      });
    },
    enabled,
    staleTime: 1000 * 60,
  });
}
