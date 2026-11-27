import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { markNoticesRead } from '../api';
import { MarkNoticesReadPayload } from '../types';

export function useMarkNoticesRead() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation({
    mutationFn: (payload: MarkNoticesReadPayload) => markNoticesRead(payload),
    onSuccess: () => {
      if (userId) {
        queryClient.invalidateQueries({ queryKey: ['moderation', 'notices', userId] });
        queryClient.invalidateQueries({ queryKey: ['moderation', 'notices', 'count', userId] });
      }
    },
  });
}
