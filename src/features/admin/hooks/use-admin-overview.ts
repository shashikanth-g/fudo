import { useQuery } from '@tanstack/react-query';
import { AdminOverviewResult } from '@/types/database';
import { useSession } from '@/features/auth';
import { getAdminOverview } from '../api';

/**
 * Hook to fetch high-level system overview statistics for the admin dashboard.
 */
export function useAdminOverview() {
  const { user } = useSession();
  const userId = user?.id;

  return useQuery<AdminOverviewResult>({
    queryKey: ['admin-overview', userId],
    queryFn: getAdminOverview,
    enabled: Boolean(userId),
    staleTime: 1000 * 60, // 1 minute
  });
}
