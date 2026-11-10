import { useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getUserPosts } from '../api';
import { UserPostItem } from '../types';

export function useUserPosts(userId: string | null | undefined) {
  const { user } = useSession();
  const currentUserId = user?.id;

  return useInfiniteQuery<UserPostItem[], Error>({
    queryKey: ['userPosts', currentUserId, userId],
    queryFn: ({ pageParam = 0 }) => {
      if (!userId) return Promise.resolve([]);
      return getUserPosts(userId, pageParam as number);
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage || lastPage.length < 18) {
        return undefined;
      }
      return allPages.length * 18;
    },
    enabled: Boolean(userId),
    staleTime: 1000 * 60,
  });
}

