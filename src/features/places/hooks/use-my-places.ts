import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { MyPlaceItem } from '@/types/database';
import { useSession } from '@/features/auth';
import { getMyPlaces } from '../api';

const PAGE_SIZE = 20;

/**
 * Infinite query hook for fetching the current user's submitted and owned places.
 */
export function useMyPlaces() {
  const { user } = useSession();
  const userId = user?.id;

  const query = useInfiniteQuery<MyPlaceItem[]>({
    queryKey: ['my-places', userId],
    queryFn: ({ pageParam = 0 }) => getMyPlaces(pageParam as number, PAGE_SIZE),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < PAGE_SIZE) {
        return undefined;
      }
      return allPages.length * PAGE_SIZE;
    },
    enabled: Boolean(userId),
    staleTime: 1000 * 60 * 2,
  });

  const places = useMemo(() => {
    if (!query.data?.pages) return [];
    const seen = new Set<string>();
    const deduplicated: MyPlaceItem[] = [];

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
    places,
  };
}
