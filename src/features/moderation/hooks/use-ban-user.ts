import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adminBanUser } from '../api';
import { AdminBanUserPayload } from '../types';

export function useBanUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: AdminBanUserPayload) => adminBanUser(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'appeals'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'moderation'] });
    },
  });
}
