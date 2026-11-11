import {
  InfiniteData,
  useInfiniteQuery,
} from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getNotifications } from '../api';
import { GetNotificationsResult } from '../types';

const PAGE_SIZE = 20;

export function useNotifications() {
  const { user } = useSession();
  const currentUserId = user?.id;

  return useInfiniteQuery<
    GetNotificationsResult[],
    Error,
    InfiniteData<GetNotificationsResult[], number>,
    (string | undefined)[],
    number
  >({
    queryKey: ['notifications', currentUserId],
    queryFn: async ({ pageParam = 0 }) => {
      return await getNotifications(pageParam, PAGE_SIZE);
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage || lastPage.length < PAGE_SIZE) {
        return undefined;
      }
      return allPages.length * PAGE_SIZE;
    },
    enabled: Boolean(currentUserId),
    staleTime: 1000 * 30, // 30 seconds
    gcTime: 1000 * 60 * 5, // 5 minutes, in-memory only (never persisted)
  });
}

