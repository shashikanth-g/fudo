import { InfiniteData, useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getGroupCandidates } from '../api';
import { GroupCandidateItem } from '../types';
import { useDebouncedValue } from './use-share-targets';

export function useGroupCandidates(
  conversationId?: string | null,
  query = ''
) {
  const { user } = useSession();
  const userId = user?.id;
  const debouncedQuery = useDebouncedValue(query.trim(), 300);

  return useInfiniteQuery<
    GroupCandidateItem[],
    Error,
    InfiniteData<GroupCandidateItem[], number>,
    ['chat', 'group-candidates', string | undefined, string, string],
    number
  >({
    queryKey: [
      'chat',
      'group-candidates',
      userId,
      conversationId ?? 'new',
      debouncedQuery,
    ],
    queryFn: async ({ pageParam = 0 }) => {
      const pageOffset = (pageParam as number) * 30;
      return getGroupCandidates(conversationId, debouncedQuery, pageOffset, 30);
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

