import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import {
  FollowListItem,
  FollowListKind,
  PublicProfileResult,
  UserPostItem,
} from '../types';

export function mapSocialErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    if (msg.includes('cannot follow yourself')) {
      return strings.social.errors.cannotFollowSelf;
    }
    if (msg.includes('too many follows')) {
      return strings.social.errors.tooManyFollows;
    }
    if (msg.includes('account does not exist')) {
      return strings.social.errors.accountNotFound;
    }
    if (msg.includes('not signed in') || msg.includes('28000')) {
      return strings.social.errors.notSignedIn;
    }
    if (
      msg.includes('network request failed') ||
      msg.includes('failed to fetch') ||
      msg.includes('networkerror') ||
      msg.includes('offline')
    ) {
      return strings.social.errors.offline;
    }
    return err.message;
  }
  return strings.social.errors.generic;
}

export async function getPublicProfile(userId: string): Promise<PublicProfileResult | null> {
  try {
    const { data, error } = await supabase.rpc('get_public_profile', {
      p_user_id: userId,
    });

    if (error) {
      throw error;
    }

    if (!data || !Array.isArray(data) || data.length === 0) {
      return null;
    }

    return (data[0] as PublicProfileResult) ?? null;
  } catch (err) {
    throw new Error(mapSocialErrorMessage(err));
  }
}

export async function getFollowList(
  userId: string,
  kind: FollowListKind,
  pageOffset = 0
): Promise<FollowListItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_follow_list', {
      p_user_id: userId,
      p_kind: kind,
      p_page_size: 20,
      p_page_offset: pageOffset,
    });

    if (error) {
      throw error;
    }

    return (data as FollowListItem[]) ?? [];
  } catch (err) {
    throw new Error(mapSocialErrorMessage(err));
  }
}

export async function getUserPosts(
  userId: string,
  pageOffset = 0
): Promise<UserPostItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_user_posts', {
      p_user_id: userId,
      p_page_size: 18,
      p_page_offset: pageOffset,
    });

    if (error) {
      throw error;
    }

    return (data as UserPostItem[]) ?? [];
  } catch (err) {
    throw new Error(mapSocialErrorMessage(err));
  }
}

export async function setFollow(userId: string, follow: boolean): Promise<number> {
  try {
    const { data, error } = await supabase.rpc('set_follow', {
      p_user_id: userId,
      p_follow: follow,
    });

    if (error) {
      throw error;
    }

    return (data as number) ?? 0;
  } catch (err) {
    throw new Error(mapSocialErrorMessage(err));
  }
}

