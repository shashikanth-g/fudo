import { Alert } from 'react-native';
import {
  InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { strings } from '@/config';
import { useProfile, useSession } from '@/features/auth';
import { PostDetails, PostWithPlace } from '@/features/posts/types';
import { CravesFeedItem } from '@/types/database';
import { addComment, deleteComment, getComments, mapEngagementErrorMessage } from '../api';
import { PostCommentItem } from '../types';

export const COMMENTS_PAGE_SIZE = 20;

export function useComments(postId: string | null | undefined) {
  const { user } = useSession();
  const userId = user?.id ?? 'anon';

  return useInfiniteQuery<PostCommentItem[], Error>({
    queryKey: ['postComments', userId, postId],
    queryFn: ({ pageParam }) => {
      if (!postId) return Promise.resolve([]);
      return getComments(postId, pageParam as number);
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage || lastPage.length < COMMENTS_PAGE_SIZE) {
        return undefined;
      }
      return allPages.length * COMMENTS_PAGE_SIZE;
    },
    enabled: Boolean(postId),
  });
}

export function useAddComment(postId: string) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const { data: profile } = useProfile();
  const userId = user?.id ?? 'anon';

  return useMutation<string, Error, string>({
    mutationFn: async (body: string) => {
      if (!user) {
        throw new Error(strings.engagement.notSignedInComment);
      }
      return await addComment(postId, body);
    },
    onSuccess: (commentId, body) => {
      const newComment: PostCommentItem = {
        comment_id: commentId,
        author_id: user?.id ?? '',
        author_username: profile?.username ?? user?.user_metadata?.username ?? 'user',
        author_display_name:
          profile?.display_name ?? user?.user_metadata?.display_name ?? null,
        author_avatar_url:
          profile?.avatar_url ?? user?.user_metadata?.avatar_url ?? null,
        author_is_verified: profile?.is_verified ?? false,
        body: body.trim(),
        created_at: new Date().toISOString(),
        is_mine: true,
        can_delete: true,
      };

      // 1. Insert new comment at the top of the comments cache
      queryClient.setQueryData<InfiniteData<PostCommentItem[]>>(
        ['postComments', userId, postId],
        old => {
          if (!old?.pages) {
            return {
              pages: [[newComment]],
              pageParams: [0],
            };
          }
          const firstPage = [newComment, ...(old.pages[0] ?? [])];
          return {
            ...old,
            pages: [firstPage, ...old.pages.slice(1)],
          };
        }
      );

      // 2. Increment comment_count in Craves Feed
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
                    comment_count: item.comment_count + 1,
                  };
                }
                return item;
              })
            ),
          };
        }
      );

      // 3. Increment comment_count in Post Detail query
      queryClient.setQueriesData<PostDetails>(
        { queryKey: ['posts', 'detail', postId] },
        old => {
          if (!old) return old;
          return {
            ...old,
            comment_count: old.comment_count + 1,
          };
        }
      );

      // 4. Increment comment_count in My Posts queries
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
                    comment_count: item.comment_count + 1,
                  };
                }
                return item;
              })
            ),
          };
        }
      );
    },
    onError: error => {
      const msg = mapEngagementErrorMessage(error);
      Alert.alert(strings.common.error, msg);
    },
  });
}

export function useDeleteComment(postId: string) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id ?? 'anon';

  return useMutation<
    void,
    Error,
    string,
    { previousComments?: InfiniteData<PostCommentItem[]> }
  >({
    mutationFn: async (commentId: string) => {
      if (!user) {
        throw new Error(strings.engagement.notSignedIn);
      }
      return await deleteComment(commentId);
    },
    onMutate: async (commentId: string) => {
      // 1. Cancel in-flight comments queries
      await queryClient.cancelQueries({ queryKey: ['postComments', userId, postId] });

      // 2. Snapshot previous comments
      const previousComments = queryClient.getQueryData<InfiniteData<PostCommentItem[]>>([
        'postComments',
        userId,
        postId,
      ]);

      // 3. Optimistically remove the comment
      queryClient.setQueryData<InfiniteData<PostCommentItem[]>>(
        ['postComments', userId, postId],
        old => {
          if (!old?.pages) return old;
          return {
            ...old,
            pages: old.pages.map(page =>
              page.filter(c => c.comment_id !== commentId)
            ),
          };
        }
      );

      // 4. Decrement comment_count in Craves Feed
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
                    comment_count: Math.max(0, item.comment_count - 1),
                  };
                }
                return item;
              })
            ),
          };
        }
      );

      // 5. Decrement comment_count in Post Detail query
      queryClient.setQueriesData<PostDetails>(
        { queryKey: ['posts', 'detail', postId] },
        old => {
          if (!old) return old;
          return {
            ...old,
            comment_count: Math.max(0, old.comment_count - 1),
          };
        }
      );

      // 6. Decrement comment_count in My Posts queries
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
                    comment_count: Math.max(0, item.comment_count - 1),
                  };
                }
                return item;
              })
            ),
          };
        }
      );

      return { previousComments };
    },
    onError: (error, _commentId, context: { previousComments?: InfiniteData<PostCommentItem[]> } | undefined) => {
      if (context?.previousComments) {
        queryClient.setQueryData(
          ['postComments', userId, postId],
          context.previousComments
        );
      }
      const msg = mapEngagementErrorMessage(error);
      Alert.alert(strings.common.error, msg);
    },
  });
}
