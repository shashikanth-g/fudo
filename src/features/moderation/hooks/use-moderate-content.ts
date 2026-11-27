import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adminModerateContent } from '../api';
import { AdminModerateContentPayload } from '../types';

export function useModerateContent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: AdminModerateContentPayload) => adminModerateContent(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'appeals'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'moderation'] });
    },
  });
}
