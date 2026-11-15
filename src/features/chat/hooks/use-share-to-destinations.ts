import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { ShareToDestinationsPayload, shareToDestinations } from '../api';
import { ShareDestinationResult } from '../types';

export function useShareToDestinations() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation<ShareDestinationResult[], Error, ShareToDestinationsPayload>({
    mutationFn: async payload => {
      return shareToDestinations(payload);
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
          void queryClient.invalidateQueries({
            queryKey: ['chat', 'conversation-info', userId, res.conversation_id],
          });
          void queryClient.invalidateQueries({
            queryKey: ['chat', 'conversation-details', userId, res.conversation_id],
          });
        }
      }
    },
  });
}
