import { InfiniteData, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { sendMessage } from '../api';
import { OptimisticChatMessageItem } from '../types';

interface SendMessageVariables {
  body: string;
  tempId?: string;
}

export function useSendMessage(conversationId: string) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation<string, Error, SendMessageVariables>({
    mutationFn: async ({ body }) => {
      if (!conversationId) throw new Error('Missing conversation ID');
      return sendMessage(conversationId, body);
    },
    onMutate: async ({ body, tempId: providedTempId }) => {
      if (!userId || !conversationId) return;

      const queryKey = ['chat', 'messages', userId, conversationId];
      await queryClient.cancelQueries({ queryKey });

      const tempId =
        providedTempId ??
        `temp-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;

      const optimisticMessage: OptimisticChatMessageItem = {
        message_id: tempId,
        sender_id: userId,
        sender_username: user.user_metadata?.username ?? 'you',
        sender_display_name: user.user_metadata?.display_name ?? null,
        sender_avatar_url: user.user_metadata?.avatar_url ?? null,
        is_mine: true,
        kind: 'text',
        body: body.trim(),
        created_at: new Date().toISOString(),
        post_id: null,
        post_thumbnail_url: null,
        post_media_type: null,
        post_dish_name: null,
        post_place_name: null,
        place_id: null,
        place_name: null,
        place_type: null,
        place_cover_url: null,
        place_rating_avg: null,
        place_rating_count: null,
        place_price_tier: null,
        sendingStatus: 'sending',
        tempId,
      };

      queryClient.setQueryData<InfiniteData<OptimisticChatMessageItem[]>>(
        queryKey,
        oldData => {
          if (!oldData || !oldData.pages || oldData.pages.length === 0) {
            return {
              pages: [[optimisticMessage]],
              pageParams: [null],
            };
          }

          const page0 = oldData.pages[0] ? [...oldData.pages[0]] : [];
          const existingIndex = page0.findIndex(
            m => m.tempId === tempId || m.message_id === tempId
          );

          if (existingIndex !== -1) {
            page0[existingIndex] = optimisticMessage;
          } else {
            page0.unshift(optimisticMessage);
          }

          return {
            ...oldData,
            pages: [page0, ...oldData.pages.slice(1)],
          };
        }
      );

      return { tempId };
    },
    onSuccess: (realMessageId, { tempId }) => {
      if (!userId || !conversationId) return;
      const queryKey = ['chat', 'messages', userId, conversationId];

      queryClient.setQueryData<InfiniteData<OptimisticChatMessageItem[]>>(
        queryKey,
        oldData => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map(page =>
              page.map(item => {
                if (item.tempId === tempId || item.message_id === tempId) {
                  return {
                    ...item,
                    message_id: realMessageId,
                    sendingStatus: 'sent',
                  };
                }
                return item;
              })
            ),
          };
        }
      );

      // Invalidate conversation list, unread counters, and refetch messages
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'conversations', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'unread-count', userId],
      });
      void queryClient.invalidateQueries({
        queryKey,
      });
    },
    onError: (err, { tempId }) => {
      if (!userId || !conversationId) return;
      const queryKey = ['chat', 'messages', userId, conversationId];

      queryClient.setQueryData<InfiniteData<OptimisticChatMessageItem[]>>(
        queryKey,
        oldData => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map(page =>
              page.map(item => {
                if (item.tempId === tempId || item.message_id === tempId) {
                  return {
                    ...item,
                    sendingStatus: 'failed',
                    clientError: err.message,
                  };
                }
                return item;
              })
            ),
          };
        }
      );
    },
  });
}

