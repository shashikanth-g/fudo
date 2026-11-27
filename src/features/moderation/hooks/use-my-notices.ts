import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getMyNotices } from '../api';
import { MyNoticeItem } from '../types';

const PAGE_SIZE = 20;

export function useMyNotices() {
  const { user } = useSession();
  const userId = user?.id;

  const query = useInfiniteQuery<MyNoticeItem[]>({
    queryKey: ['moderation', 'notices', userId],
    queryFn: ({ pageParam = 0 }) =>
      getMyNotices({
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
    enabled: Boolean(userId),
    staleTime: 1000 * 30,
  });

  const notices = useMemo(() => {
    if (!query.data?.pages) return [];
    const seen = new Set<string>();
    const deduplicated: MyNoticeItem[] = [];

    for (const page of query.data.pages) {
      for (const item of page) {
        if (!seen.has(item.notice_id)) {
          seen.add(item.notice_id);
          deduplicated.push(item);
        }
      }
    }

    return deduplicated;
  }, [query.data]);

  return {
    ...query,
    notices,
  };
}
