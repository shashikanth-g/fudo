import { strings } from '@/config';
import { deletePostFiles } from '@/lib/media';
import { supabase } from '@/lib/supabase';
import { Post } from '@/types/database';
import {
  CreatePostParams,
  PostAuthor,
  PostDetails,
  PostWithPlace,
  UpdatePostParams,
} from '../types';

export function mapPostErrorMessage(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes('network') ||
    lower.includes('fetch failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('offline')
  ) {
    return strings.posts.errors.offline;
  }

  if (lower.includes('daily post limit reached')) {
    return strings.posts.errors.dailyLimit;
  }

  if (lower.includes('you can only post about approved places')) {
    return strings.posts.errors.approvedPlacesOnly;
  }

  if (lower.includes('post media must be uploaded through fudo')) {
    return strings.posts.errors.mediaMustBeFudo;
  }

  if (lower.includes('post fields cannot be changed')) {
    return strings.posts.errors.fieldsCannotBeChanged;
  }

  return rawMessage || strings.posts.errors.generic;
}

export async function createPost(params: CreatePostParams): Promise<Post> {
  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      throw new Error(strings.auth.errors.sessionExpired);
    }

    const { data, error } = await supabase
      .from('posts')
      .insert({
        user_id: user.id,
        place_id: params.placeId,
        media_type: params.mediaType,
        media_urls: params.mediaUrls,
        thumbnail_url: params.thumbnailUrl ?? null,
        caption: params.caption ?? null,
        dish_name: params.dishName ?? null,
        status: 'active',
      })
      .select()
      .single();

    if (error) {
      throw new Error(mapPostErrorMessage(error.message));
    }

    return data as Post;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.posts.errors.generic);
  }
}

export async function getMyPosts(
  pageOffset = 0,
  pageSize = 18
): Promise<PostWithPlace[]> {
  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return [];
    }

    const { data, error } = await supabase
      .from('posts')
      .select('*, places(name)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(pageOffset, pageOffset + pageSize - 1);

    if (error) {
      throw new Error(mapPostErrorMessage(error.message));
    }

    return (data || []) as unknown as PostWithPlace[];
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.posts.errors.generic);
  }
}

export async function getPost(id: string): Promise<PostDetails | null> {
  const cleanId = id.trim();
  if (!cleanId) return null;

  try {
    // 1. Attempt query with embedded places and profiles
    const { data, error } = await supabase
      .from('posts')
      .select('*, places(name), profiles(username, display_name, avatar_url, is_verified)')
      .eq('id', cleanId)
      .maybeSingle();

    if (error) {
      if (__DEV__) {
        console.warn('[getPost embedded select error, falling back to direct query]', {
          code: error.code,
          message: error.message,
          id: cleanId,
        });
      }

      // If embedded join failed (e.g. RLS on embedded table or schema cache issue),
      // query the posts table directly
      const { data: basePost, error: baseError } = await supabase
        .from('posts')
        .select('*')
        .eq('id', cleanId)
        .maybeSingle();

      if (baseError) {
        throw new Error(mapPostErrorMessage(baseError.message));
      }

      if (!basePost) {
        return null;
      }

      const postWithFallbacks: PostDetails = {
        ...(basePost as Post),
        places: null,
        profiles: null,
      };

      // Fallback query for places
      if (basePost.place_id) {
        try {
          const { data: placeData } = await supabase
            .from('places')
            .select('name')
            .eq('id', basePost.place_id)
            .maybeSingle();
          if (placeData) {
            postWithFallbacks.places = placeData as { name: string };
          }
        } catch {
          // Keep null if place query fails
        }
      }

      // Fallback query for author profile
      if (basePost.user_id) {
        try {
          const { data: profileData } = await supabase
            .from('profiles')
            .select('username, display_name, avatar_url, is_verified')
            .eq('id', basePost.user_id)
            .maybeSingle();
          if (profileData) {
            postWithFallbacks.profiles = profileData as PostAuthor;
          }
        } catch {
          // Keep null if profile query fails
        }
      }

      return postWithFallbacks;
    }

    if (!data) {
      return null;
    }

    const postDetails = data as unknown as PostDetails;

    // If places embed returned null for this user, attempt separate query
    if (!postDetails.places && postDetails.place_id) {
      try {
        const { data: placeData } = await supabase
          .from('places')
          .select('name')
          .eq('id', postDetails.place_id)
          .maybeSingle();
        if (placeData) {
          postDetails.places = placeData as { name: string };
        }
      } catch {
        // Keep null if place query fails
      }
    }

    // If profiles embed returned null for this user, attempt separate query
    if (!postDetails.profiles && postDetails.user_id) {
      try {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('username, display_name, avatar_url, is_verified')
          .eq('id', postDetails.user_id)
          .maybeSingle();
        if (profileData) {
          postDetails.profiles = profileData as PostAuthor;
        }
      } catch {
        // Keep null if profile query fails
      }
    }

    return postDetails;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.posts.errors.generic);
  }
}

export async function updatePost(
  id: string,
  params: UpdatePostParams
): Promise<Post> {
  try {
    const { data, error } = await supabase
      .from('posts')
      .update({
        caption: params.caption ?? null,
        dish_name: params.dish_name ?? null,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw new Error(mapPostErrorMessage(error.message));
    }

    return data as Post;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.posts.errors.generic);
  }
}

export async function deletePost(post: {
  id: string;
  media_urls: string[];
  thumbnail_url?: string | null;
}): Promise<void> {
  try {
    const { error } = await supabase
      .from('posts')
      .delete()
      .eq('id', post.id);

    if (error) {
      throw new Error(mapPostErrorMessage(error.message));
    }

    // Best-effort storage deletion
    const urls = [...post.media_urls];
    if (post.thumbnail_url) {
      urls.push(post.thumbnail_url);
    }
    void deletePostFiles(urls);
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.posts.errors.generic);
  }
}

export async function getMyPostCount(): Promise<number> {
  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return 0;
    }

    const { count, error } = await supabase
      .from('posts')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id);

    if (error) {
      throw new Error(mapPostErrorMessage(error.message));
    }

    return count ?? 0;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.posts.errors.generic);
  }
}

