import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import { PostCommentItem } from '../types';

export function mapEngagementErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    if (msg.includes('too many likes') || msg.includes('too many yums')) {
      return strings.engagement.tooManyLikes;
    }
    if (msg.includes('too many comments')) {
      return strings.engagement.tooManyComments;
    }
    if (msg.includes('only like active posts') || msg.includes('only yum active posts')) {
      return strings.engagement.onlyActiveLikes;
    }
    if (msg.includes('only comment on active posts')) {
      return strings.engagement.onlyActiveComments;
    }
    if (msg.includes('cannot be empty')) {
      return strings.engagement.commentEmpty;
    }
    if (msg.includes('too long')) {
      return strings.engagement.commentTooLong;
    }
    if (msg.includes('not signed in') || msg.includes('28000')) {
      return strings.engagement.notSignedIn;
    }
    if (
      msg.includes('network request failed') ||
      msg.includes('failed to fetch') ||
      msg.includes('networkerror') ||
      msg.includes('offline')
    ) {
      return strings.engagement.offlineNotice;
    }
    return err.message;
  }
  return strings.engagement.genericError;
}

export async function setPostLike(postId: string, liked: boolean): Promise<number> {
  try {
    const { data, error } = await supabase.rpc('set_post_like', {
      p_post_id: postId,
      p_liked: liked,
    });

    if (error) {
      throw error;
    }

    return (data as number) ?? 0;
  } catch (err) {
    throw new Error(mapEngagementErrorMessage(err));
  }
}

export async function getMyLikeState(postId: string): Promise<boolean> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return false;
    }

    const { data, error } = await supabase
      .from('post_likes')
      .select('post_id')
      .eq('post_id', postId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      throw error;
    }

    return Boolean(data);
  } catch {
    return false;
  }
}

export async function addComment(postId: string, body: string): Promise<string> {
  try {
    const { data, error } = await supabase.rpc('add_post_comment', {
      p_post_id: postId,
      p_body: body,
    });

    if (error) {
      throw error;
    }

    return data as string;
  } catch (err) {
    throw new Error(mapEngagementErrorMessage(err));
  }
}

export async function deleteComment(commentId: string): Promise<void> {
  try {
    const { error } = await supabase.rpc('delete_post_comment', {
      p_comment_id: commentId,
    });

    if (error) {
      throw error;
    }
  } catch (err) {
    throw new Error(mapEngagementErrorMessage(err));
  }
}

export async function getComments(
  postId: string,
  pageOffset: number = 0
): Promise<PostCommentItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_post_comments', {
      p_post_id: postId,
      p_page_size: 20,
      p_page_offset: pageOffset,
    });

    if (error) {
      throw error;
    }

    return (data as PostCommentItem[]) ?? [];
  } catch (err) {
    throw new Error(mapEngagementErrorMessage(err));
  }
}

