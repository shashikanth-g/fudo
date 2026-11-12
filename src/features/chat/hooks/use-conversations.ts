import { useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getConversations } from '../api';
import { ConversationFilter, ConversationListItem } from '../types';

export function useConversations(filter: ConversationFilter = 'inbox') {
  const { user } = useSession();
  const userId = user?.id;

  return useInfiniteQuery<ConversationListItem[], Error>({
    queryKey: ['chat', 'conversations', userId, filter],
    queryFn: async ({ pageParam = 0 }) => {
      const pageOffset = (pageParam as number) * 20;
      return getConversations(filter, pageOffset, 20);
    },
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage || lastPage.length < 20) {
        return undefined;
      }
      return allPages.length;
    },
    initialPageParam: 0,
    enabled: Boolean(userId),
    staleTime: 1000 * 15,
  });
}

