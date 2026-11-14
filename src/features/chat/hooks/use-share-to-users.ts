import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { ShareToUsersPayload, shareToUsers } from '../api';
import { ShareRecipientResult } from '../types';

export function useShareToUsers() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation<ShareRecipientResult[], Error, ShareToUsersPayload>({
    mutationFn: async payload => {
      return shareToUsers(payload);
    },
    onSuccess: results => {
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

      for (const res of results) {
        if (res.conversation_id) {
          void queryClient.invalidateQueries({
            queryKey: ['chat', 'messages', userId, res.conversation_id],
          });
          void queryClient.invalidateQueries({
            queryKey: ['chat', 'membership', userId, res.conversation_id],
          });
        }
      }
    },
  });
}

