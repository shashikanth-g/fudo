import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { AdminListPlacesResult, PlaceStatus } from '@/types/database';
import { useSession } from '@/features/auth';
import { getAdminPlaces } from '../api';

const PAGE_SIZE = 20;

/**
 * Infinite query hook for searching and listing all places in the directory.
 */
export function useAdminPlaces(
  queryText?: string | null,
  status?: PlaceStatus | null
) {
  const { user } = useSession();
  const userId = user?.id;

  const query = useInfiniteQuery<AdminListPlacesResult[]>({
    queryKey: ['admin-places', userId, queryText, status],
    queryFn: ({ pageParam = 0 }) =>
      getAdminPlaces({
        p_query: queryText ?? null,
        p_status: status ?? null,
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
    const deduplicated: AdminListPlacesResult[] = [];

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
