import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { GetPlaceReviewsResult } from '@/types/database';
import { getPlaceReviews } from '../api';

const PAGE_SIZE = 10;

export function usePlaceReviews(id: string | undefined) {
  const query = useInfiniteQuery<GetPlaceReviewsResult[]>({
    queryKey: ['placeReviews', id],
    queryFn: ({ pageParam = 0 }) => {
      if (!id) return Promise.resolve([]);
      return getPlaceReviews(id, pageParam as number);
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < PAGE_SIZE) {
        return undefined;
      }
      return allPages.length * PAGE_SIZE;
    },
    enabled: Boolean(id),
    staleTime: 1000 * 60 * 2,
  });

  const reviews = useMemo(() => {
    if (!query.data?.pages) return [];
    const seen = new Set<string>();
    const deduplicated: GetPlaceReviewsResult[] = [];

    for (const page of query.data.pages) {
      for (const item of page) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          deduplicated.push(item);
        }
      }
    }

    return deduplicated;
  }, [query.data]);

  return {
    ...query,
    reviews,
  };
}
