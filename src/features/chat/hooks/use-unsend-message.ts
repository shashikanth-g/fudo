import { InfiniteData, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { deleteMyMessage } from '../api';
import { OptimisticChatMessageItem } from '../types';

interface UnsendVariables {
  messageId: string;
}

interface UnsendContext {
  previousData?: InfiniteData<OptimisticChatMessageItem[], string | null>;
}

export function useUnsendMessage(conversationId: string) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation<void, Error, UnsendVariables, UnsendContext>({
    mutationFn: async ({ messageId }) => {
      return deleteMyMessage(messageId);
    },
    onMutate: async ({ messageId }) => {
      if (!userId || !conversationId) return {};

      const queryKey = ['chat', 'messages', userId, conversationId];
      await queryClient.cancelQueries({ queryKey });

      const previousData =
        queryClient.getQueryData<InfiniteData<OptimisticChatMessageItem[], string | null>>(
          queryKey
        );

      queryClient.setQueryData<InfiniteData<OptimisticChatMessageItem[], string | null>>(
        queryKey,
        old => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map(page =>
              page.filter(
                m => m.message_id !== messageId && m.tempId !== messageId
              )
            ),
          };
        }
      );

      return { previousData };
    },
    onError: (_err, _vars, context) => {
      if (!userId || !conversationId) return;
      const queryKey = ['chat', 'messages', userId, conversationId];
      if (context?.previousData) {
        queryClient.setQueryData(queryKey, context.previousData);
      }
    },
    onSuccess: () => {
      if (!userId) return;
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'conversations', userId],
      });
      if (conversationId) {
        void queryClient.invalidateQueries({
          queryKey: ['chat', 'messages', userId, conversationId],
        });
      }
    },
  });
}

