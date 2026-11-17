import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getUserStories } from '../api';
import { UserStoryItem } from '../types';

export const USER_STORIES_QUERY_KEY = (userId?: string, authorId?: string) => [
  'stories',
  'user',
  userId ?? 'anonymous',
  authorId ?? 'unknown',
];

/**
 * Fetches an author's active, unexpired stories ordered oldest first.
 */
export function useUserStories(authorId?: string | null) {
  const { user } = useSession();
  const userId = user?.id;

  return useQuery<UserStoryItem[]>({
    queryKey: USER_STORIES_QUERY_KEY(userId, authorId ?? undefined),
    queryFn: () => {
      if (!authorId) return [];
      return getUserStories(authorId);
    },
    enabled: Boolean(userId && authorId),
    staleTime: 30000,
  });
}
