import { InfiniteData, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { sendMessage } from '../api';
import { OptimisticChatMessageItem } from '../types';

interface SendMessageVariables {
  body: string;
  tempId?: string;
}

interface SendMessageContext {
  tempId: string;
}

let tempCounter = 0;

export function useSendMessage(conversationId: string) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation<string, Error, SendMessageVariables, SendMessageContext | undefined>({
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
        `temp-${Date.now()}-${++tempCounter}-${Math.random().toString(36).substring(2, 8)}`;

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
        system_event: null,
        target_user_id: null,
        target_display_name: null,
        target_username: null,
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
    onSuccess: (realMessageId, variables, context) => {
      if (!userId || !conversationId) return;
      const activeTempId = variables.tempId ?? context?.tempId;
      const queryKey = ['chat', 'messages', userId, conversationId];

      queryClient.setQueryData<InfiniteData<OptimisticChatMessageItem[]>>(
        queryKey,
        oldData => {
          if (!oldData || !oldData.pages || oldData.pages.length === 0) return oldData;

          // Check if real message already exists in any page (e.g. from realtime refetch)
          const realAlreadyExists = oldData.pages.some(page =>
            page.some(
              item =>
                item.message_id === realMessageId &&
                (!activeTempId || (item.tempId !== activeTempId && item.message_id !== activeTempId))
            )
          );

          const page0 = oldData.pages[0] ? [...oldData.pages[0]] : [];

          if (realAlreadyExists) {
            // Real one is already in cache; just remove the temp one
            const filteredPage0 = page0.filter(
              item =>
                (!activeTempId || item.tempId !== activeTempId) &&
                item.message_id !== activeTempId
            );
            return {
              ...oldData,
              pages: [filteredPage0, ...oldData.pages.slice(1)],
            };
          }

          // Otherwise replace temp message with real one in page 0 only
          const updatedPage0 = page0.map(item => {
            if (
              (activeTempId && item.tempId === activeTempId) ||
              item.message_id === activeTempId
            ) {
              return {
                ...item,
                message_id: realMessageId,
                tempId: undefined,
                sendingStatus: 'sent' as const,
              };
            }
            return item;
          });

          return {
            ...oldData,
            pages: [updatedPage0, ...oldData.pages.slice(1)],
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
    onError: (err, variables, context) => {
      if (!userId || !conversationId) return;
      const activeTempId = variables.tempId ?? context?.tempId;
      const queryKey = ['chat', 'messages', userId, conversationId];

      queryClient.setQueryData<InfiniteData<OptimisticChatMessageItem[]>>(
        queryKey,
        oldData => {
          if (!oldData || !oldData.pages || oldData.pages.length === 0) return oldData;

          const page0 = oldData.pages[0] ? [...oldData.pages[0]] : [];
          const updatedPage0 = page0.map(item => {
            if (
              (activeTempId && item.tempId === activeTempId) ||
              item.message_id === activeTempId
            ) {
              return {
                ...item,
                sendingStatus: 'failed' as const,
                clientError: err.message,
              };
            }
            return item;
          });

          return {
            ...oldData,
            pages: [updatedPage0, ...oldData.pages.slice(1)],
          };
        }
      );
    },
  });
}

