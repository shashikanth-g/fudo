import { InfiniteData, useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getShareDestinations } from '../api';
import { ShareDestinationItem } from '../types';
import { useDebouncedValue } from './use-share-targets';

export function useShareDestinations(query = '') {
  const { user } = useSession();
  const userId = user?.id;
  const debouncedQuery = useDebouncedValue(query.trim(), 300);

  return useInfiniteQuery<
    ShareDestinationItem[],
    Error,
    InfiniteData<ShareDestinationItem[], number>,
    ['chat', 'share-destinations', string | undefined, string],
    number
  >({
    queryKey: ['chat', 'share-destinations', userId, debouncedQuery],
    queryFn: async ({ pageParam = 0 }) => {
      const pageOffset = (pageParam as number) * 30;
      return getShareDestinations(debouncedQuery, pageOffset, 30);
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
          const key =
            item.dest_kind === 'person'
              ? `person:${item.user_id}`
              : `group:${item.conversation_id}`;
          if (seen.has(key)) return false;
          seen.add(key);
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
