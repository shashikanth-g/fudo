import { Session, User } from '@supabase/supabase-js';
import { strings } from '@/config/strings';
import { supabase } from '@/lib/supabase';
import { Profile } from '@/types/database';
import { LogInParams, ProfileSetupParams, SignUpParams } from '../types';

/**
 * Data access layer for authentication and profiles.
 * Strictly decoupled from UI components.
 */

export async function signUpWithEmail({
  email,
  password,
  accountType,
}: SignUpParams): Promise<{ user: User | null; session: Session | null }> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      data: {
        account_type: accountType,
        onboarded: false,
      },
    },
  });

  if (error) {
    throw new Error(mapAuthErrorMessage(error.message, error.code));
  }

  return {
    user: data.user,
    session: data.session,
  };
}

export async function signInWithEmail({
  email,
  password,
}: LogInParams): Promise<{ user: User | null; session: Session | null }> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error) {
    throw new Error(mapAuthErrorMessage(error.message, error.code));
  }

  return {
    user: data.user,
    session: data.session,
  };
}

export async function signOutUser(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message);
  }
}

export async function getProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    await signOutUser().catch(() => {});
    throw new Error(strings.auth.errors.accountNotFound);
  }

  return data as Profile;
}

export async function saveProfileSetup(
  userId: string,
  params: ProfileSetupParams
): Promise<Profile> {
  const cleanUsername = params.username.trim().toLowerCase();
  const cleanDisplayName = params.displayName.trim();
  const cleanBio = params.bio ? params.bio.trim() : null;

  // 1. Update public.profiles row using maybeSingle() instead of single()
  const { data, error } = await supabase
    .from('profiles')
    .update({
      username: cleanUsername,
      display_name: cleanDisplayName,
      bio: cleanBio,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .select()
    .maybeSingle();

  if (error) {
    // Unique violation code from PostgreSQL
    if (error.code === '23505' || error.message.toLowerCase().includes('unique')) {
      throw new Error(strings.auth.validation.usernameTaken);
    }
    throw new Error(error.message);
  }

  // If no row is returned, treat it as profile not found: sign out and notify user
  if (!data) {
    await signOutUser().catch(() => {});
    throw new Error(strings.auth.errors.accountNotFound);
  }

  // 2. Mark onboarding as complete in auth user metadata
  const { error: metaError } = await supabase.auth.updateUser({
    data: {
      onboarded: true,
    },
  });

  if (metaError) {
    throw new Error(metaError.message);
  }

  return data as Profile;
}

/**
 * Maps Supabase raw auth error strings to friendly UI copy.
 */
export function mapAuthErrorMessage(rawMessage: string, code?: string): string {
  const lower = rawMessage.toLowerCase();
  const codeLower = (code ?? '').toLowerCase();

  if (lower.includes('invalid login credentials') || lower.includes('invalid credentials')) {
    return strings.auth.errors.invalidCredentials;
  }
  if (lower.includes('user already registered') || lower.includes('already registered')) {
    return strings.auth.errors.userAlreadyExists;
  }
  if (lower.includes('password should be') || lower.includes('weak password')) {
    return strings.auth.errors.weakPassword;
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return strings.auth.errors.tooManyRequests;
  }
  if (
    lower.includes('email not confirmed') ||
    lower.includes('email_not_confirmed') ||
    codeLower === 'email_not_confirmed'
  ) {
    return strings.auth.errors.emailNotConfirmed;
  }
  if (lower.includes('user not found')) {
    return strings.auth.errors.accountNotFound;
  }
  if (lower.includes('network') || lower.includes('fetch failed')) {
    return strings.auth.errors.networkError;
  }

  return rawMessage || strings.auth.errors.generic;
}
