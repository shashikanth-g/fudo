import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { leaveConversation } from '../api';

export function useLeaveConversation() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation<void, Error, string>({
    mutationFn: async (conversationId: string) => {
      return leaveConversation(conversationId);
    },
    onSuccess: (_, conversationId) => {
      if (!userId) return;
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'conversations', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'unread-count', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'request-count', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'membership', userId, conversationId],
      });
    },
  });
}

