import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { startDirectConversation } from '../api';

export function useStartConversation() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation<string, Error, string>({
    mutationFn: async (targetUserId: string) => {
      return startDirectConversation(targetUserId);
    },
    onSuccess: (conversationId) => {
      if (!userId) return;
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'conversations', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'membership', userId, conversationId],
      });
    },
  });
}

