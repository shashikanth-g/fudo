import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adminResolveAppeal } from '../api';
import { AdminResolveAppealPayload } from '../types';

export function useResolveAppeal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: AdminResolveAppealPayload) => adminResolveAppeal(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'appeals'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'moderation'] });
    },
  });
}
