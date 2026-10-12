import { useQuery } from '@tanstack/react-query';
import { Profile } from '@/types/database';
import { getProfile } from '../api';
import { useSession } from './use-session';

export function useProfile() {
  const { user } = useSession();
  const userId = user?.id;

  return useQuery<Profile, Error>({
    queryKey: ['profile', userId],
    queryFn: () => {
      if (!userId) {
        throw new Error('User is not authenticated');
      }
      return getProfile(userId);
    },
    enabled: Boolean(userId),
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}
