import { useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getMessages } from '../api';
import { ChatMessageItem } from '../types';

export function useMessages(conversationId: string) {
  const { user } = useSession();
  const userId = user?.id;

  return useInfiniteQuery<ChatMessageItem[], Error>({
    queryKey: ['chat', 'messages', userId, conversationId],
    queryFn: async ({ pageParam = null }) => {
      return getMessages(
        conversationId,
        pageParam as string | null,
        30
      );
    },
    getNextPageParam: lastPage => {
      if (!lastPage || lastPage.length < 30) {
        return undefined;
      }
      const oldestItem = lastPage[lastPage.length - 1];
      return oldestItem?.created_at ?? undefined;
    },
    initialPageParam: null,
    enabled: Boolean(userId && conversationId),
    staleTime: 1000 * 5,
  });
}

