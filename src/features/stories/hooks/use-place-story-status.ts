import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getPlacesStoryStatus } from '../api';
import { PlaceStoryStatusItem } from '../types';

export const PLACE_STORY_STATUS_QUERY_KEY = (userId?: string, placeId?: string | null) => [
  'place-story-status',
  userId ?? 'anonymous',
  placeId ?? 'none',
];

/**
 * Hook to fetch public story status indicators for a specific food place.
 */
export function usePlaceStoryStatus(placeId?: string | null) {
  const { user } = useSession();
  const userId = user?.id;

  return useQuery<PlaceStoryStatusItem | null, Error>({
    queryKey: PLACE_STORY_STATUS_QUERY_KEY(userId, placeId),
    queryFn: async () => {
      if (!placeId) return null;
      const results = await getPlacesStoryStatus([placeId]);
      return results[0] ?? null;
    },
    enabled: Boolean(userId) && Boolean(placeId),
    staleTime: 30000,
  });
}
