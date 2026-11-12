import { useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getBlockedUsers } from '../api';
import { BlockedUserItem } from '../types';

export function useBlockedUsers() {
  const { user } = useSession();
  const userId = user?.id;

  return useInfiniteQuery<BlockedUserItem[], Error>({
    queryKey: ['chat', 'blocked-users', userId],
    queryFn: async ({ pageParam = 0 }) => {
      const pageOffset = (pageParam as number) * 30;
      return getBlockedUsers(pageOffset, 30);
    },
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage || lastPage.length < 30) {
        return undefined;
      }
      return allPages.length;
    },
    initialPageParam: 0,
    enabled: Boolean(userId),
    staleTime: 1000 * 30,
  });
}

