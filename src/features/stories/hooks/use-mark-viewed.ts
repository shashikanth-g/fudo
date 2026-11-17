import { useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { markStoryViewed } from '../api';
import { StoryFeedItem, UserStoryItem } from '../types';
import { STORY_FEED_QUERY_KEY } from './use-story-feed';
import { USER_STORIES_QUERY_KEY } from './use-user-stories';

export interface MarkViewedTarget {
  storyId: string;
  authorId: string;
}

/**
 * Fires markStoryViewed once per story per viewer session.
 * Updates the cached feed optimistically (lowers unseen_count, sets has_unseen to false when 0).
 * Never marks current user's own stories.
 */
export function useMarkViewed() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  const markedIdsRef = useRef<Set<string>>(new Set());

  const markViewed = useCallback(
    (target: MarkViewedTarget) => {
      if (!userId) return;
      if (target.authorId === userId) return; // Do not mark my own stories
      if (markedIdsRef.current.has(target.storyId)) return; // Fire once per session

      markedIdsRef.current.add(target.storyId);

      // 1. Optimistically update feed cache
      queryClient.setQueryData<StoryFeedItem[]>(
        STORY_FEED_QUERY_KEY(userId),
        oldFeed => {
          if (!oldFeed) return oldFeed;
          return oldFeed.map(item => {
            if (item.user_id === target.authorId) {
              const newUnseen = Math.max(0, item.unseen_count - 1);
              return {
                ...item,
                unseen_count: newUnseen,
                has_unseen: newUnseen > 0,
              };
            }
            return item;
          });
        }
      );

      // 2. Optimistically update author's user stories cache
      queryClient.setQueryData<UserStoryItem[]>(
        USER_STORIES_QUERY_KEY(userId, target.authorId),
        oldStories => {
          if (!oldStories) return oldStories;
          return oldStories.map(story => {
            if (story.story_id === target.storyId) {
              return { ...story, seen: true };
            }
            return story;
          });
        }
      );

      // 3. Fire server RPC in background
      void markStoryViewed(target.storyId).catch(err => {
        if (__DEV__) {
          console.warn('[useMarkViewed] Failed to mark story viewed:', err);
        }
      });
    },
    [userId, queryClient]
  );

  return { markViewed };
}
