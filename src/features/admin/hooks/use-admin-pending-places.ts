import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { AdminListPendingPlacesResult } from '@/types/database';
import { useSession } from '@/features/auth';
import { getAdminPendingPlaces } from '../api';

const PAGE_SIZE = 20;

/**
 * Infinite query hook for listing pending place submissions (oldest first).
 */
export function useAdminPendingPlaces() {
  const { user } = useSession();
  const userId = user?.id;

  const query = useInfiniteQuery<AdminListPendingPlacesResult[]>({
    queryKey: ['admin-pending-places', userId],
    queryFn: ({ pageParam = 0 }) =>
      getAdminPendingPlaces({
        p_page_size: PAGE_SIZE,
        p_page_offset: pageParam as number,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < PAGE_SIZE) {
        return undefined;
      }
      return allPages.length * PAGE_SIZE;
    },
    enabled: Boolean(userId),
    staleTime: 1000 * 30,
  });

  const places = useMemo(() => {
    if (!query.data?.pages) return [];
    const seen = new Set<string>();
    const deduplicated: AdminListPendingPlacesResult[] = [];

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
