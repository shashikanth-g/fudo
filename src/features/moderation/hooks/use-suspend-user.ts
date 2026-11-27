import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adminSuspendUser } from '../api';
import { AdminSuspendUserPayload } from '../types';

export function useSuspendUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: AdminSuspendUserPayload) => adminSuspendUser(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'appeals'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'moderation'] });
    },
  });
}
