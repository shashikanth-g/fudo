import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { adminUserModerationSummary } from '../api';
import { AdminUserModerationSummaryResult } from '../types';

export function useUserModerationSummary(targetUserId: string | null | undefined) {
  const { user } = useSession();
  const currentUserId = user?.id;

  return useQuery<AdminUserModerationSummaryResult>({
    queryKey: ['admin', 'moderation', 'summary', currentUserId, targetUserId],
    queryFn: () => adminUserModerationSummary({ userId: targetUserId as string }),
    enabled: Boolean(currentUserId && targetUserId),
    staleTime: 1000 * 30,
  });
}
