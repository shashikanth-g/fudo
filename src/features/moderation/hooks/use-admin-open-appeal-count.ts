import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { adminOpenAppealCount } from '../api';

export function useAdminOpenAppealCount() {
  const { user } = useSession();
  const currentUserId = user?.id;

  return useQuery<number>({
    queryKey: ['admin', 'appeals', 'count', currentUserId],
    queryFn: () => adminOpenAppealCount(),
    enabled: Boolean(currentUserId),
    staleTime: 1000 * 30,
    refetchOnWindowFocus: true,
  });
}
