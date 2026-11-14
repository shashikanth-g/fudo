import { useEffect, useState } from 'react';
import { InfiniteData, useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getShareTargets } from '../api';
import { ShareTargetItem } from '../types';

export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

export function useShareTargets(query = '') {
  const { user } = useSession();
  const userId = user?.id;
  const debouncedQuery = useDebouncedValue(query.trim(), 300);

  return useInfiniteQuery<
    ShareTargetItem[],
    Error,
    InfiniteData<ShareTargetItem[], number>,
    ['chat', 'share-targets', string | undefined, string],
    number
  >({
    queryKey: ['chat', 'share-targets', userId, debouncedQuery],
    queryFn: async ({ pageParam = 0 }) => {
      const pageOffset = (pageParam as number) * 30;
      return getShareTargets(debouncedQuery, pageOffset, 30);
    },
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage || lastPage.length < 30) {
        return undefined;
      }
      return allPages.length;
    },
    initialPageParam: 0,
    select: data => {
      const seen = new Set<string>();
      const dedupedPages = data.pages.map(page =>
        page.filter(item => {
          if (seen.has(item.user_id)) return false;
          seen.add(item.user_id);
          return true;
        })
      );
      return {
        ...data,
        pages: dedupedPages,
      };
    },
    enabled: Boolean(userId),
    staleTime: 1000 * 15,
  });
}
