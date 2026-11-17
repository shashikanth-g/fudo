import { useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getStoryViewers } from '../api';
import { StoryViewerItem } from '../types';

export const STORY_VIEWERS_QUERY_KEY = (userId?: string, storyId?: string) => [
  'stories',
  'viewers',
  userId ?? 'anonymous',
  storyId ?? 'unknown',
];

const PAGE_SIZE = 30;

/**
 * Infinite query for fetching viewers of an active story owned by the user.
 */
export function useStoryViewers(storyId?: string | null) {
  const { user } = useSession();
  const userId = user?.id;

  return useInfiniteQuery<StoryViewerItem[]>({
    queryKey: STORY_VIEWERS_QUERY_KEY(userId, storyId ?? undefined),
    queryFn: ({ pageParam = 0 }) => {
      if (!storyId) return Promise.resolve([]);
      return getStoryViewers(storyId, pageParam as number, PAGE_SIZE);
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < PAGE_SIZE) {
        return undefined;
      }
      return allPages.length * PAGE_SIZE;
    },
    enabled: Boolean(userId && storyId),
    staleTime: 10000,
  });
}
