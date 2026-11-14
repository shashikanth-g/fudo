import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import {
  createPost,
  deletePost,
  getMyPostCount,
  getMyPosts,
  getPost,
  updatePost,
} from '../api';
import { CreatePostParams, PostDetails, PostWithPlace, UpdatePostParams } from '../types';

export const POSTS_PAGE_SIZE = 18;

export function useMyPosts() {
  const { user } = useSession();
  const userId = user?.id ?? '';

  return useInfiniteQuery<PostWithPlace[], Error>({
    queryKey: ['posts', 'my-posts', userId],
    queryFn: ({ pageParam }) => getMyPosts(pageParam as number, POSTS_PAGE_SIZE),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage || lastPage.length < POSTS_PAGE_SIZE) {
        return undefined;
      }
      return allPages.length * POSTS_PAGE_SIZE;
    },
    enabled: Boolean(userId),
    staleTime: 1000 * 60 * 2,
  });
}

export function useMyPostCount() {
  const { user } = useSession();
  const userId = user?.id ?? '';

  return useQuery<number, Error>({
    queryKey: ['posts', 'my-count', userId],
    queryFn: () => getMyPostCount(),
    enabled: Boolean(userId),
    staleTime: 1000 * 60 * 2,
  });
}

export function usePost(id: string | null | undefined) {
  const { user } = useSession();
  const userId = user?.id ?? '';
  const cleanId = id?.trim() ?? '';

  return useQuery<PostDetails | null, Error>({
    queryKey: ['posts', 'detail', cleanId, userId],
    queryFn: async () => {
      if (!cleanId) return null;
      return getPost(cleanId);
    },
    enabled: Boolean(cleanId),
    staleTime: 1000 * 60 * 2,
  });
}

export function useCreatePost() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id ?? '';

  return useMutation({
    mutationFn: (params: CreatePostParams) => createPost(params),
    onSuccess: (newPost) => {
      queryClient.invalidateQueries({ queryKey: ['posts', 'my-posts', userId] });
      queryClient.invalidateQueries({ queryKey: ['posts', 'my-count', userId] });
      queryClient.setQueryData(['posts', 'detail', newPost.id, userId], newPost);
    },
  });
}

export function useUpdatePost(id: string) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id ?? '';

  return useMutation({
    mutationFn: (params: UpdatePostParams) => updatePost(id, params),
    onSuccess: (updatedPost) => {
      queryClient.invalidateQueries({ queryKey: ['posts', 'my-posts', userId] });
      queryClient.invalidateQueries({ queryKey: ['posts', 'detail', id, userId] });
      queryClient.setQueryData(['posts', 'detail', id, userId], (old: PostDetails | undefined) => {
        if (!old) return old;
        return {
          ...old,
          caption: updatedPost.caption,
          dish_name: updatedPost.dish_name,
          updated_at: updatedPost.updated_at,
        };
      });
    },
  });
}

export function useDeletePost() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id ?? '';

  return useMutation({
    mutationFn: (post: { id: string; media_urls: string[]; thumbnail_url?: string | null }) =>
      deletePost(post),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['posts', 'my-posts', userId] });
      queryClient.invalidateQueries({ queryKey: ['posts', 'my-count', userId] });
      queryClient.invalidateQueries({ queryKey: ['posts', 'detail', variables.id, userId] });
      queryClient.removeQueries({ queryKey: ['posts', 'detail', variables.id, userId] });
    },
  });
}

