import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getPublicProfile } from '../api';
import { PublicProfileResult } from '../types';

export function usePublicProfile(userId: string | null | undefined) {
  const { user } = useSession();
  const currentUserId = user?.id;

  return useQuery<PublicProfileResult | null, Error>({
    queryKey: ['publicProfile', currentUserId, userId],
    queryFn: () => {
      if (!userId) return null;
      return getPublicProfile(userId);
    },
    enabled: Boolean(userId),
    staleTime: 1000 * 60,
  });
}

