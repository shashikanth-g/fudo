import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { reportContent, ReportContentPayload } from '../api';

export function useReportContent() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation({
    mutationFn: (payload: ReportContentPayload) => reportContent(payload),
    onSuccess: () => {
      // If admin is signed in, invalidate admin reports and count
      if (userId) {
        queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
      }
    },
  });
}
