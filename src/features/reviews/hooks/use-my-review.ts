import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getMyReview } from '../api';
import { ReviewData } from '../types';

export function useMyReview(placeId: string | undefined) {
  const { user } = useSession();
  const userId = user?.id;

  return useQuery<ReviewData | null>({
    queryKey: ['myReview', userId, placeId],
    queryFn: () => {
      if (!placeId || !userId) return Promise.resolve(null);
      return getMyReview(placeId);
    },
    enabled: Boolean(placeId && userId),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}
