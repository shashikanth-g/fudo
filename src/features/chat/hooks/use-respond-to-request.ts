import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { respondToRequest } from '../api';

export function useRespondToRequest() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation<void, Error, { conversationId: string; accept: boolean }>({
    mutationFn: async ({ conversationId, accept }) => {
      return respondToRequest(conversationId, accept);
    },
    onSuccess: (_, { conversationId }) => {
      if (!userId) return;
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'conversations', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'request-count', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'unread-count', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'membership', userId, conversationId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'messages', userId, conversationId],
      });
    },
  });
}

