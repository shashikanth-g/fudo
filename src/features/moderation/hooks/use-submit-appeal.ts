import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { submitAppeal } from '../api';
import { SubmitAppealPayload } from '../types';

export function useSubmitAppeal() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation({
    mutationFn: (payload: SubmitAppealPayload) => submitAppeal(payload),
    onSuccess: () => {
      if (userId) {
        queryClient.invalidateQueries({ queryKey: ['moderation', 'notices', userId] });
        queryClient.invalidateQueries({ queryKey: ['moderation', 'restriction', userId] });
      }
    },
  });
}
