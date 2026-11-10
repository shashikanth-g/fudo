import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getMyLikeState } from '../api';

export function usePostLikeState(postId: string | null | undefined) {
  const { user } = useSession();
  const userId = user?.id ?? 'anon';

  return useQuery<boolean, Error>({
    queryKey: ['postLikeState', userId, postId],
    queryFn: () => {
      if (!postId) return false;
      return getMyLikeState(postId);
    },
    enabled: Boolean(user && postId),
    staleTime: 1000 * 60 * 5,
  });
}

