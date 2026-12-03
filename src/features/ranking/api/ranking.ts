import { supabase } from '@/lib/supabase';

/**
 * Records a qualified post view via `record_post_view` RPC.
 * FIRE AND FORGET:
 * - Never awaited by UI code
 * - Never throws
 * - Never shows an error to the user
 * - In __DEV__ logs call and any errors with console.warn
 */
export async function recordPostView(
  postId: string,
  watchedMs: number
): Promise<void> {
  if (!postId || !Number.isFinite(watchedMs) || watchedMs < 2000) {
    return;
  }

  const clampedMs = Math.min(Math.round(watchedMs), 600000);

  try {
    if (__DEV__) {
      console.warn('[Ranking] record_post_view', {
        postId,
        watchedMs: clampedMs,
      });
    }

    const { error } = await supabase.rpc('record_post_view', {
      p_post_id: postId,
      p_watched_ms: clampedMs,
    });

    if (error && __DEV__) {
      console.warn('[Ranking] record_post_view error:', error);
    }
  } catch (err) {
    if (__DEV__) {
      console.warn('[Ranking] record_post_view unexpected error:', err);
    }
  }
}

/**
 * Records a post share event via `record_post_share` RPC.
 * FIRE AND FORGET:
 * - Never awaited by UI code
 * - Never throws
 * - Never shows an error to the user
 * - In __DEV__ logs call and any errors with console.warn
 */
export async function recordPostShare(postId: string): Promise<void> {
  if (!postId) return;

  try {
    if (__DEV__) {
      console.warn('[Ranking] record_post_share', { postId });
    }

    const { error } = await supabase.rpc('record_post_share', {
      p_post_id: postId,
    });

    if (error && __DEV__) {
      console.warn('[Ranking] record_post_share error:', error);
    }
  } catch (err) {
    if (__DEV__) {
      console.warn('[Ranking] record_post_share unexpected error:', err);
    }
  }
}
