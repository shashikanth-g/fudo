import { Alert } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { strings } from '@/config';
import { useSession } from '@/features/auth';
import { deleteStoryFiles } from '@/lib/media';
import { deleteStory } from '../api';
import { StoryFeedItem, UserStoryItem } from '../types';
import { STORY_FEED_QUERY_KEY } from './use-story-feed';
import { USER_STORIES_QUERY_KEY } from './use-user-stories';

export interface DeleteStoryParams {
  storyId: string;
  mediaUrls?: (string | null | undefined)[];
}

export function useDeleteStory() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  const mutation = useMutation({
    mutationFn: async ({ storyId, mediaUrls }: DeleteStoryParams) => {
      await deleteStory(storyId);

      // Best-effort cleanup of storage files
      const cleanUrls = (mediaUrls ?? []).filter((u): u is string => Boolean(u));
      if (cleanUrls.length > 0) {
        void deleteStoryFiles(cleanUrls).catch(() => {});
      }
    },
    onSuccess: (_, variables) => {
      if (!userId) return;

      // 1. Remove from my stories cache
      queryClient.setQueryData<UserStoryItem[]>(
        USER_STORIES_QUERY_KEY(userId, userId),
        oldStories => {
          if (!oldStories) return oldStories;
          return oldStories.filter(s => s.story_id !== variables.storyId);
        }
      );

      // 2. Decrement story_count in feed cache or remove entry if 0
      queryClient.setQueryData<StoryFeedItem[]>(
        STORY_FEED_QUERY_KEY(userId),
        oldFeed => {
          if (!oldFeed) return oldFeed;
          return oldFeed
            .map(item => {
              if (item.user_id === userId) {
                const newCount = Math.max(0, item.story_count - 1);
                return {
                  ...item,
                  story_count: newCount,
                };
              }
              return item;
            })
            .filter(item => (item.user_id === userId ? item.story_count > 0 : true));
        }
      );

      // Invalidate to guarantee server alignment
      void queryClient.invalidateQueries({
        queryKey: STORY_FEED_QUERY_KEY(userId),
      });
      void queryClient.invalidateQueries({
        queryKey: USER_STORIES_QUERY_KEY(userId, userId),
      });
    },
  });

  const confirmAndDelete = (
    params: DeleteStoryParams,
    onSuccessCallback?: () => void
  ) => {
    Alert.alert(
      strings.stories.viewer.deleteTitle,
      strings.stories.viewer.deleteMessage,
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.stories.viewer.deleteConfirm,
          style: 'destructive',
          onPress: async () => {
            try {
              await mutation.mutateAsync(params);
              onSuccessCallback?.();
            } catch (err: unknown) {
              const msg =
                err instanceof Error
                  ? err.message
                  : strings.stories.errors.generic;
              Alert.alert(strings.common.error, msg);
            }
          },
        },
      ]
    );
  };

  return {
    ...mutation,
    confirmAndDelete,
  };
}
