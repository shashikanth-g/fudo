import { useQuery } from '@tanstack/react-query';
import { getMyReview } from '../api';
import { ReviewData } from '../types';

export function useMyReview(placeId: string | undefined) {
  return useQuery<ReviewData | null>({
    queryKey: ['myReview', placeId],
    queryFn: () => {
      if (!placeId) return Promise.resolve(null);
      return getMyReview(placeId);
    },
    enabled: Boolean(placeId),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}
