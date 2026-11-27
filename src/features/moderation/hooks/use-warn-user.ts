import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adminWarnUser } from '../api';
import { AdminWarnUserPayload } from '../types';

export function useWarnUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: AdminWarnUserPayload) => adminWarnUser(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'appeals'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'moderation'] });
    },
  });
}
