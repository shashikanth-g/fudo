import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getUnreadNoticeCount } from '../api';

export function useUnreadNoticeCount() {
  const { user } = useSession();
  const userId = user?.id;

  return useQuery<number>({
    queryKey: ['moderation', 'notices', 'count', userId],
    queryFn: () => getUnreadNoticeCount(),
    enabled: Boolean(userId),
    staleTime: 1000 * 30,
    refetchOnWindowFocus: true,
  });
}
