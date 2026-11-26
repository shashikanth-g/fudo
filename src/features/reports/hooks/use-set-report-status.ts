import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adminSetReportStatus, AdminSetReportStatusPayload } from '../api';

export function useSetReportStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: AdminSetReportStatusPayload) => adminSetReportStatus(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
    },
  });
}
