import { Alert } from 'react-native';
import { InfiniteData, useMutation, useQueryClient } from '@tanstack/react-query';
import { strings } from '@/config';
import { useSession } from '@/features/auth';
import { PostDetails, PostWithPlace } from '@/features/posts/types';
import { CravesFeedItem } from '@/types/database';
import { mapEngagementErrorMessage, setPostLike } from '../api';
import { ToggleLikeVariables } from '../types';

// Module-level set to guard against concurrent in-flight requests for the same post
const inFlightPostIds = new Set<string>();

interface ToggleLikeContext {
  previousFeed?: [unknown, unknown][];
  previousPostDetails?: [unknown, unknown][];
  previousMyPosts?: [unknown, unknown][];
  previousLikeState?: boolean;
  postId: string;
}

export function useToggleLike() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id ?? 'anon';

  return useMutation<number, Error, ToggleLikeVariables, ToggleLikeContext>({
    mutationFn: async ({ postId, liked }) => {
      if (!user) {
        throw new Error(strings.engagement.notSignedInLike);
      }
      if (inFlightPostIds.has(postId)) {
        // Return existing like count from cache or 0 if a request is already in flight
        return 0;
      }
      inFlightPostIds.add(postId);
      try {
        return await setPostLike(postId, liked);
      } finally {
        inFlightPostIds.delete(postId);
      }
    },
    onMutate: async ({ postId, liked }) => {
      if (!user) {
        return { postId };
      }

      // 1. Cancel in-flight queries that could overwrite our optimistic values
      await queryClient.cancelQueries({ queryKey: ['cravesFeed'] });
      await queryClient.cancelQueries({ queryKey: ['posts', 'detail', postId] });
      await queryClient.cancelQueries({ queryKey: ['posts', 'my-posts'] });
      await queryClient.cancelQueries({ queryKey: ['postLikeState', userId, postId] });

      // 2. Snapshot previous state
      const previousFeed = queryClient.getQueriesData({ queryKey: ['cravesFeed'] });
      const previousPostDetails = queryClient.getQueriesData({
        queryKey: ['posts', 'detail', postId],
      });
      const previousMyPosts = queryClient.getQueriesData({ queryKey: ['posts', 'my-posts'] });
      const previousLikeState = queryClient.getQueryData<boolean>([
        'postLikeState',
        userId,
        postId,
      ]);

      // 3. Optimistically patch Craves Feed pages
      queryClient.setQueriesData<InfiniteData<CravesFeedItem[]>>(
        { queryKey: ['cravesFeed'] },
        old => {
          if (!old?.pages) return old;
          return {
            ...old,
            pages: old.pages.map(page =>
              page.map(item => {
                if (item.post_id === postId) {
                  const countDiff = liked
                    ? item.liked_by_me ? 0 : 1
                    : item.liked_by_me ? -1 : 0;
                  return {
                    ...item,
                    liked_by_me: liked,
                    like_count: Math.max(0, item.like_count + countDiff),
                  };
                }
                return item;
              })
            ),
          };
        }
      );

      // 4. Optimistically patch Post Detail query
      queryClient.setQueriesData<PostDetails>(
        { queryKey: ['posts', 'detail', postId] },
        old => {
          if (!old) return old;
          const countDiff = liked ? 1 : -1;
          return {
            ...old,
            like_count: Math.max(0, old.like_count + countDiff),
          };
        }
      );

      // 5. Optimistically patch My Posts query
      queryClient.setQueriesData<InfiniteData<PostWithPlace[]>>(
        { queryKey: ['posts', 'my-posts'] },
        old => {
          if (!old?.pages) return old;
          return {
            ...old,
            pages: old.pages.map(page =>
              page.map(item => {
                if (item.id === postId) {
                  const countDiff = liked ? 1 : -1;
                  return {
                    ...item,
                    like_count: Math.max(0, item.like_count + countDiff),
                  };
                }
                return item;
              })
            ),
          };
        }
      );

      // 6. Optimistically patch individual post like state
      queryClient.setQueryData<boolean>(['postLikeState', userId, postId], liked);

      return {
        previousFeed,
        previousPostDetails,
        previousMyPosts,
        previousLikeState,
        postId,
      };
    },
    onError: (error, { postId }, context) => {
      inFlightPostIds.delete(postId);

      // Roll back Craves Feed
      if (context?.previousFeed) {
        for (const [key, data] of context.previousFeed) {
          queryClient.setQueryData(key as readonly unknown[], data);
        }
      }

      // Roll back Post Detail
      if (context?.previousPostDetails) {
        for (const [key, data] of context.previousPostDetails) {
          queryClient.setQueryData(key as readonly unknown[], data);
        }
      }

      // Roll back My Posts
      if (context?.previousMyPosts) {
        for (const [key, data] of context.previousMyPosts) {
          queryClient.setQueryData(key as readonly unknown[], data);
        }
      }

      // Roll back individual like state
      if (context?.previousLikeState !== undefined) {
        queryClient.setQueryData(['postLikeState', userId, postId], context.previousLikeState);
      }

      const msg = mapEngagementErrorMessage(error);
      Alert.alert(strings.common.error, msg);
    },
    onSuccess: (serverCount, { postId, liked }) => {
      inFlightPostIds.delete(postId);

      // Sync exact server count into caches
      queryClient.setQueriesData<InfiniteData<CravesFeedItem[]>>(
        { queryKey: ['cravesFeed'] },
        old => {
          if (!old?.pages) return old;
          return {
            ...old,
            pages: old.pages.map(page =>
              page.map(item => {
                if (item.post_id === postId) {
                  return {
                    ...item,
                    liked_by_me: liked,
                    like_count: serverCount,
                  };
                }
                return item;
              })
            ),
          };
        }
      );

      queryClient.setQueriesData<PostDetails>(
        { queryKey: ['posts', 'detail', postId] },
        old => {
          if (!old) return old;
          return {
            ...old,
            like_count: serverCount,
          };
        }
      );

      queryClient.setQueriesData<InfiniteData<PostWithPlace[]>>(
        { queryKey: ['posts', 'my-posts'] },
        old => {
          if (!old?.pages) return old;
          return {
            ...old,
            pages: old.pages.map(page =>
              page.map(item => {
                if (item.id === postId) {
                  return {
                    ...item,
                    like_count: serverCount,
                  };
                }
                return item;
              })
            ),
          };
        }
      );
    },
  });
}

