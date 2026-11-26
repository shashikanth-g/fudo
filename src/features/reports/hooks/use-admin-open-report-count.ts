import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { adminOpenReportCount } from '../api';

export function useAdminOpenReportCount() {
  const { user } = useSession();
  const userId = user?.id;

  return useQuery<number>({
    queryKey: ['admin', 'reports', 'count', userId],
    queryFn: () => adminOpenReportCount(),
    enabled: Boolean(userId),
    staleTime: 1000 * 30,
    refetchOnWindowFocus: true,
  });
}
