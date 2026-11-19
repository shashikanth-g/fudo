import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { createStory, CreateStoryPayload } from '../api';
import { STORY_FEED_QUERY_KEY } from './use-story-feed';
import { USER_STORIES_QUERY_KEY } from './use-user-stories';

export function useCreateStory() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation({
    mutationFn: (payload: CreateStoryPayload) => createStory(payload),
    onSuccess: () => {
      const currentUserId = user?.id ?? userId;
      if (currentUserId) {
        void queryClient.invalidateQueries({
          queryKey: STORY_FEED_QUERY_KEY(currentUserId),
        });
        void queryClient.invalidateQueries({
          queryKey: USER_STORIES_QUERY_KEY(currentUserId, currentUserId),
        });
      }
      void queryClient.invalidateQueries({
        queryKey: ['stories', 'feed'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['stories', 'user'],
      });
    },
  });
}
