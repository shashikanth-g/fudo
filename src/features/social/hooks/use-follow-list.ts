import { useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getFollowList } from '../api';
import { FollowListItem, FollowListKind } from '../types';

export function useFollowList(
  userId: string | null | undefined,
  kind: FollowListKind
) {
  const { user } = useSession();
  const currentUserId = user?.id;

  return useInfiniteQuery<FollowListItem[], Error>({
    queryKey: ['followList', currentUserId, userId, kind],
    queryFn: ({ pageParam = 0 }) => {
      if (!userId) return Promise.resolve([]);
      return getFollowList(userId, kind, pageParam as number);
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage || lastPage.length < 20) {
        return undefined;
      }
      return allPages.length * 20;
    },
    enabled: Boolean(userId),
    staleTime: 1000 * 30,
  });
}

