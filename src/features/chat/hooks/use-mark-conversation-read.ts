import { useCallback } from 'react';
import { InfiniteData, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { markRead } from '../api';
import { ConversationFilter, ConversationListItem } from '../types';

/**
 * Hook to mark a conversation as read and immediately update React Query cache.
 */
export function useMarkConversationRead() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  const markConversationAsRead = useCallback(
    async (conversationId: string): Promise<void> => {
      if (!conversationId || !userId) return;

      try {
        await markRead(conversationId);

        // Immediately update unread_count to 0 in EVERY cached conversation list page (inbox & requests)
        const filters: ConversationFilter[] = ['inbox', 'requests'];
        filters.forEach(filter => {
          queryClient.setQueriesData<InfiniteData<ConversationListItem[]>>(
            { queryKey: ['chat', 'conversations', userId, filter] },
            oldData => {
              if (!oldData || !oldData.pages) return oldData;
              let changed = false;

              const updatedPages = oldData.pages.map(page =>
                page.map(item => {
                  if (item.conversation_id === conversationId) {
                    if (item.unread_count !== 0) {
                      changed = true;
                      return { ...item, unread_count: 0 };
                    }
                  }
                  return item;
                })
              );

              if (!changed) return oldData;

              return {
                ...oldData,
                pages: updatedPages,
              };
            }
          );
        });

        // Refetch/invalidate unread chat count and request count (the tab badges)
        void queryClient.invalidateQueries({
          queryKey: ['chat', 'unread-count', userId],
        });
        void queryClient.invalidateQueries({
          queryKey: ['chat', 'request-count', userId],
        });

        // Invalidate conversation lists so any next active fetch has authoritative server data
        void queryClient.invalidateQueries({
          queryKey: ['chat', 'conversations', userId],
        });
      } catch (err) {
        if (__DEV__) {
          console.warn('[markRead] conversation, error:', conversationId, err);
        }
      }
    },
    [queryClient, userId]
  );

  return { markConversationAsRead };
}
