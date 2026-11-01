import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import { Profile } from '@/types/database';
import {
  ActivityItem,
  PaginatedResponse,
  ProfileActivityQuery,
  UserProfile,
} from '../types';

export interface UpdateMyProfileParams {
  username?: string;
  display_name?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
}

/**
 * Updates editable profile attributes for the current authenticated user:
 * ONLY updates username, display_name, bio, and avatar_url.
 * Never modifies account_type, is_verified, followers_count, or following_count.
 */
export async function updateMyProfile(
  params: UpdateMyProfileParams
): Promise<Profile> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error(strings.auth.errors.accountNotFound);
  }

  // Construct update payload with strictly allowed fields
  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (params.username !== undefined) {
    payload.username = params.username.trim().toLowerCase();
  }

  if (params.display_name !== undefined) {
    payload.display_name = params.display_name
      ? params.display_name.trim()
      : null;
  }

  if (params.bio !== undefined) {
    payload.bio = params.bio ? params.bio.trim() : null;
  }

  if (params.avatar_url !== undefined) {
    payload.avatar_url = params.avatar_url ? params.avatar_url.trim() : null;
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', user.id)
    .select()
    .maybeSingle();

  if (error) {
    const rawMsg = error.message || '';
    const code = error.code || '';

    if (code === '23505' || rawMsg.toLowerCase().includes('unique')) {
      throw new Error(strings.editProfile.validation.usernameTaken);
    }

    if (
      rawMsg.toLowerCase().includes('profile photos must be uploaded through fudo') ||
      rawMsg.toLowerCase().includes('place photos must be uploaded through fudo')
    ) {
      throw new Error(strings.profile.avatar.invalidStorageUrl);
    }

    if (
      rawMsg.toLowerCase().includes('network') ||
      rawMsg.toLowerCase().includes('fetch failed')
    ) {
      throw new Error(strings.auth.errors.networkError);
    }

    throw new Error(rawMsg || strings.auth.errors.generic);
  }

  if (!data) {
    throw new Error(strings.auth.errors.accountNotFound);
  }

  return data as Profile;
}

/**
 * Changes the current authenticated user's password via Supabase Auth.
 */
export async function changePassword(newPassword: string): Promise<void> {
  if (!newPassword || newPassword.length < 8) {
    throw new Error(strings.settings.changePassword.errorTooShort);
  }

  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    const raw = error.message.toLowerCase();
    if (raw.includes('network') || raw.includes('fetch failed')) {
      throw new Error(strings.auth.errors.networkError);
    }
    if (raw.includes('weak password') || raw.includes('password should be')) {
      throw new Error(strings.auth.errors.weakPassword);
    }
    throw new Error(error.message);
  }
}

/**
 * Calls delete_my_account RPC with exact confirmation string and signs the user out.
 */
export async function deleteMyAccount(confirmText: string): Promise<void> {
  const { error } = await supabase.rpc('delete_my_account', {
    p_confirm: confirmText,
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes('admin accounts cannot be deleted')) {
      throw new Error(strings.settings.deleteAccount.adminError);
    }
    if (msg.includes('type delete to confirm')) {
      throw new Error(strings.settings.deleteAccount.confirmError);
    }
    if (msg.includes('not signed in')) {
      throw new Error(strings.auth.errors.accountNotFound);
    }
    if (msg.includes('network') || msg.includes('fetch failed')) {
      throw new Error(strings.auth.errors.networkError);
    }
    throw new Error(error.message);
  }

  // Followed by signing out to ensure credentials and tokens are dropped
  await supabase.auth.signOut().catch(() => {});
}

/**
 * Backwards compatibility data access helpers.
 */
export async function fetchUserProfile(): Promise<UserProfile> {
  return {
    id: 'user_1',
    name: 'Food Explorer',
    handle: '@foodie',
    avatarUrl: '',
    bio: 'Finding the most delectable dishes in town.',
    reviewsCount: 12,
    favouritesCount: 34,
    followersCount: 148,
    followingCount: 92,
  };
}

export async function fetchUserActivity(
  _params: ProfileActivityQuery
): Promise<PaginatedResponse<ActivityItem>> {
  return {
    data: [],
    page: 1,
    pageSize: 10,
    hasMore: false,
    total: 0,
  };
}
