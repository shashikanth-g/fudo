import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getMyOwnedPlaces } from '../api';
import { GetMyOwnedPlacesResult } from '../types';

/**
 * Hook to fetch all food places owned by the authenticated user.
 * Scoped by userId to prevent cross-account cache leaks.
 */
export function useMyOwnedPlaces() {
  const { user } = useSession();
  const userId = user?.id;

  return useQuery<GetMyOwnedPlacesResult[], Error>({
    queryKey: ['my-owned-places', userId],
    queryFn: getMyOwnedPlaces,
    enabled: Boolean(userId),
    staleTime: 1000 * 60, // 1 minute
  });
}
