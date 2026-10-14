import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { MyClaimItem } from '@/types/database';
import { getMyClaims } from '../api';

const PAGE_SIZE = 20;

/**
 * Infinite query hook for fetching the current user's submitted ownership claims.
 */
export function useMyClaims() {
  const query = useInfiniteQuery<MyClaimItem[]>({
    queryKey: ['my-claims'],
    queryFn: ({ pageParam = 0 }) => getMyClaims(pageParam as number, PAGE_SIZE),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < PAGE_SIZE) {
        return undefined;
      }
      return allPages.length * PAGE_SIZE;
    },
    staleTime: 1000 * 60 * 2,
  });

  const claims = useMemo(() => {
    if (!query.data?.pages) return [];
    const seen = new Set<string>();
    const deduplicated: MyClaimItem[] = [];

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
    claims,
  };
}
