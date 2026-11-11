import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import { clearPendingDeepLink } from '@/features/share';
import { Profile } from '@/types/database';
import { saveProfileSetup, signInWithEmail, signOutUser, signUpWithEmail } from '../api';
import { AuthContextValue, LogInParams, ProfileSetupParams, SignUpParams } from '../types';

const AuthContext = createContext<AuthContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const previousUserIdRef = React.useRef<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    let initialValidationDone = false;

    // 1. Restore and validate session on app startup
    async function restoreAndValidateSession() {
      try {
        const {
          data: { session: initialSession },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (!isMounted) return;

        if (sessionError || !initialSession) {
          queryClient.cancelQueries();
          queryClient.clear();
          previousUserIdRef.current = null;
          setSession(null);
          setUser(null);
          return;
        }

        // Validate session with the server
        const {
          data: { user: validatedUser },
          error: getUserError,
        } = await supabase.auth.getUser();

        if (!isMounted) return;

        if (getUserError) {
          const status = getUserError.status;
          const msg = getUserError.message.toLowerCase();
          const isNetworkError =
            msg.includes('network') ||
            msg.includes('fetch failed') ||
            msg.includes('failed to fetch') ||
            getUserError.name === 'AuthRetryableFetchError';

          if (isNetworkError) {
            // Keep saved session for offline users
            previousUserIdRef.current = initialSession.user?.id ?? null;
            setSession(initialSession);
            setUser(initialSession.user ?? null);
          } else if (
            status === 401 ||
            status === 403 ||
            msg.includes('user not found')
          ) {
            // Stale / deleted account: sign out and clear local state
            await supabase.auth.signOut().catch(() => {});
            queryClient.cancelQueries();
            queryClient.clear();
            previousUserIdRef.current = null;
            setSession(null);
            setUser(null);
          } else {
            // Other auth errors
            await supabase.auth.signOut().catch(() => {});
            queryClient.cancelQueries();
            queryClient.clear();
            previousUserIdRef.current = null;
            setSession(null);
            setUser(null);
          }
        } else if (!validatedUser) {
          // No user returned
          await supabase.auth.signOut().catch(() => {});
          queryClient.cancelQueries();
          queryClient.clear();
          previousUserIdRef.current = null;
          setSession(null);
          setUser(null);
        } else {
          if (
            previousUserIdRef.current &&
            previousUserIdRef.current !== validatedUser.id
          ) {
            queryClient.cancelQueries();
            queryClient.clear();
          }
          previousUserIdRef.current = validatedUser.id;
          setSession(initialSession);
          setUser(validatedUser);
        }
      } catch {
        if (isMounted) {
          queryClient.cancelQueries();
          queryClient.clear();
          previousUserIdRef.current = null;
          setSession(null);
          setUser(null);
        }
      } finally {
        if (isMounted) {
          initialValidationDone = true;
          setIsLoading(false);
        }
      }
    }

    restoreAndValidateSession();

    // 2. Listen to real-time auth changes (sign in, sign out, token refresh)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, currentSession) => {
      if (!isMounted) return;

      const newUserId = currentSession?.user?.id ?? null;

      if (event === 'SIGNED_OUT') {
        clearPendingDeepLink();
        queryClient.cancelQueries();
        queryClient.clear();
        previousUserIdRef.current = null;
      } else if (
        previousUserIdRef.current &&
        newUserId &&
        previousUserIdRef.current !== newUserId
      ) {
        // User changed (e.g. logged into a different account)
        queryClient.cancelQueries();
        queryClient.clear();
        previousUserIdRef.current = newUserId;
      } else if (newUserId) {
        previousUserIdRef.current = newUserId;
      }

      // Prevent INITIAL_SESSION event from overriding the async validation
      if (!initialValidationDone && event === 'INITIAL_SESSION') {
        return;
      }
      setSession(currentSession);
      setUser(currentSession?.user ?? null);
      if (initialValidationDone) {
        setIsLoading(false);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [queryClient]);

  const refreshSession = async () => {
    const {
      data: { session: refreshedSession },
    } = await supabase.auth.getSession();
    setSession(refreshedSession);
    setUser(refreshedSession?.user ?? null);
  };

  const handleSignUp = async (params: SignUpParams) => {
    queryClient.cancelQueries();
    queryClient.clear();
    const res = await signUpWithEmail(params);
    if (res.session) {
      previousUserIdRef.current = res.user?.id ?? null;
      setSession(res.session);
      setUser(res.user);
    }
    return res;
  };

  const handleLogIn = async (params: LogInParams) => {
    queryClient.cancelQueries();
    queryClient.clear();
    const res = await signInWithEmail(params);
    if (res.session) {
      previousUserIdRef.current = res.user?.id ?? null;
      setSession(res.session);
      setUser(res.user);
    }
    return res;
  };

  const handleLogOut = async () => {
    queryClient.cancelQueries();
    queryClient.clear();
    previousUserIdRef.current = null;
    await signOutUser();
    setSession(null);
    setUser(null);
  };

  const handleCompleteProfileSetup = async (params: ProfileSetupParams): Promise<Profile> => {
    if (!user) {
      throw new Error('No authenticated user found.');
    }
    try {
      const profile = await saveProfileSetup(user.id, params);

      // Immediately populate react-query profile cache for current user and invalidate views
      queryClient.setQueryData(['profile', user.id], profile);
      queryClient.invalidateQueries({ queryKey: ['profile', user.id] });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['places'] });
      queryClient.invalidateQueries({ queryKey: ['place-reviews'] });
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      queryClient.invalidateQueries({ queryKey: ['admin-owners'] });
      queryClient.invalidateQueries({ queryKey: ['admin-claims'] });
      queryClient.invalidateQueries({ queryKey: ['admin-actions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-suggestions'] });
      queryClient.invalidateQueries({ queryKey: ['my-places'] });
      queryClient.invalidateQueries({ queryKey: ['my-claims'] });
      queryClient.invalidateQueries({ queryKey: ['owner-places'] });
      queryClient.invalidateQueries({ queryKey: ['my-owned-places'] });

      // Refresh user state so user_metadata.onboarded updates
      await refreshSession();
      return profile;
    } catch (err) {
      if (err instanceof Error && err.message === strings.auth.errors.accountNotFound) {
        setSession(null);
        setUser(null);
      }
      throw err;
    }
  };

  const onboarded = Boolean(user?.user_metadata?.onboarded);

  const value: AuthContextValue = {
    session,
    user,
    isLoading,
    onboarded,
    signUp: handleSignUp,
    logIn: handleLogIn,
    logOut: handleLogOut,
    completeProfileSetup: handleCompleteProfileSetup,
    refreshSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useSession(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return context;
}
