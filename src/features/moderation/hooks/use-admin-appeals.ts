import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { adminListAppeals } from '../api';
import { AdminAppealItem, AppealStatus } from '../types';

const PAGE_SIZE = 20;

export function useAdminAppeals(status: AppealStatus | 'all' = 'open') {
  const { user } = useSession();
  const currentUserId = user?.id;

  const query = useInfiniteQuery<AdminAppealItem[]>({
    queryKey: ['admin', 'appeals', currentUserId, status],
    queryFn: ({ pageParam = 0 }) =>
      adminListAppeals({
        status,
        pageSize: PAGE_SIZE,
        pageOffset: pageParam as number,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < PAGE_SIZE) {
        return undefined;
      }
      return allPages.length * PAGE_SIZE;
    },
    enabled: Boolean(currentUserId),
    staleTime: 1000 * 30,
  });

  const appeals = useMemo(() => {
    if (!query.data?.pages) return [];
    const seen = new Set<string>();
    const deduplicated: AdminAppealItem[] = [];

    for (const page of query.data.pages) {
      for (const item of page) {
        if (!seen.has(item.appeal_id)) {
          seen.add(item.appeal_id);
          deduplicated.push(item);
        }
      }
    }

    return deduplicated;
  }, [query.data]);

  return {
    ...query,
    appeals,
  };
}
