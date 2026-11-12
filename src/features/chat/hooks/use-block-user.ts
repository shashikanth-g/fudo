import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { setUserBlock } from '../api';

export function useBlockUser() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation<void, Error, { targetUserId: string; block: boolean }>({
    mutationFn: async ({ targetUserId, block }) => {
      return setUserBlock(targetUserId, block);
    },
    onSuccess: () => {
      if (!userId) return;
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'conversations', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'blocked-users', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'messages', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['social'],
      });
    },
  });
}

