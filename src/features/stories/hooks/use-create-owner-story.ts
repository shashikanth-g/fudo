import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { createOwnerStory, CreateOwnerStoryPayload } from '../api';
import { STORY_FEED_QUERY_KEY } from './use-story-feed';
import { USER_STORIES_QUERY_KEY } from './use-user-stories';

export function useCreateOwnerStory() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation({
    mutationFn: (payload: CreateOwnerStoryPayload) => createOwnerStory(payload),
    onSuccess: () => {
      if (userId) {
        void queryClient.invalidateQueries({
          queryKey: STORY_FEED_QUERY_KEY(userId),
        });
        void queryClient.invalidateQueries({
          queryKey: USER_STORIES_QUERY_KEY(userId, userId),
        });
      }
      void queryClient.invalidateQueries({
        queryKey: ['nearby-owner-stories'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['place-story-status'],
      });
    },
  });
}
