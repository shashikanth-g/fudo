import { InfiniteData, useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { dedupeById } from '@/lib/dedupe';
import { getMessages } from '../api';
import { ChatMessageItem } from '../types';

export function useMessages(conversationId: string) {
  const { user } = useSession();
  const userId = user?.id;

  return useInfiniteQuery<
    ChatMessageItem[],
    Error,
    InfiniteData<ChatMessageItem[], string | null>,
    ['chat', 'messages', string | undefined, string],
    string | null
  >({
    queryKey: ['chat', 'messages', userId, conversationId],
    queryFn: async ({ pageParam = null }) => {
      const items = await getMessages(
        conversationId,
        pageParam as string | null,
        30
      );
      return dedupeById(items, m => m.message_id, 'useMessages queryFn');
    },
    getNextPageParam: lastPage => {
      if (!lastPage || lastPage.length < 30) {
        return undefined;
      }
      const oldestItem = lastPage[lastPage.length - 1];
      return oldestItem?.created_at ?? undefined;
    },
    initialPageParam: null,
    select: data => {
      const seen = new Set<string>();
      const dedupedPages = data.pages.map((page, pageIdx) => {
        return page.filter(item => {
          const id = String(item.message_id);
          if (seen.has(id)) {
            if (__DEV__) {
              console.warn(
                `[dedupe] Dropped duplicate message id "${id}" in useMessages page ${pageIdx}`
              );
            }
            return false;
          }
          seen.add(id);
          return true;
        });
      });
      return {
        ...data,
        pages: dedupedPages,
      };
    },
    enabled: Boolean(userId && conversationId),
    staleTime: 1000 * 5,
  });
}

