import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { AdminListClaimsResult, ClaimStatus } from '@/types/database';
import { useSession } from '@/features/auth';
import { getAdminClaims } from '../api';

const PAGE_SIZE = 20;

/**
 * Infinite query hook for listing ownership claims by status.
 */
export function useAdminClaims(status: ClaimStatus = 'pending') {
  const { user } = useSession();
  const userId = user?.id;

  const query = useInfiniteQuery<AdminListClaimsResult[]>({
    queryKey: ['admin-claims', userId, status],
    queryFn: ({ pageParam = 0 }) =>
      getAdminClaims({
        p_status: status,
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

  const claims = useMemo(() => {
    if (!query.data?.pages) return [];
    const seen = new Set<string>();
    const deduplicated: AdminListClaimsResult[] = [];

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
