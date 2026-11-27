import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adminLiftSanction } from '../api';
import { AdminLiftSanctionPayload } from '../types';

export function useLiftSanction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: AdminLiftSanctionPayload) => adminLiftSanction(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'appeals'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'moderation'] });
    },
  });
}
